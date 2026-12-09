// The merchant bot. Everything a shop owner does happens here: create the shop,
// add and edit products, read orders. No dashboard, no password.
import { tg, shopUrl, siteBase } from './telegram.js';
import { cleanText } from './sanitize.js';
import { parsePrice, formatPrice } from './price.js';
import { aboutBotHtml, PAGE_LINKS } from './pages.js';
import { ordersPageLink } from './db.js';
import { trimOldOrders } from './orders.js';
import { normPhone } from './phone.js';
import { FLAG_REASONS, addFlag, clearFlagsElsewhere, flagsForPhone, flagLine } from './flags.js';

const OWNER_TG_URL = 'https://t.me/ramadan2ibrahim';
const OWNER_WA_URL = 'https://wa.me/201550046769';
const STATE_TTL_MS = 15 * 60 * 1000;

const RESERVED = new Set(['admin', 'administrator', 'root', 'www', 'app', 'api', 'demo', 'shop', 'shops', 's', 'new', 'support', 'help', 'official', 'telegram', 'bot', 'static', 'assets', 'img', 'qr', 'preview', 'sitemap', 'robots', 'login', 'signup', 'owner', 'fast', 'fastmarket', 'fast-market', 'divct', 'divctor', 'test', 'null', 'undefined', 'about', 'privacy', 'terms', 'contact']);

function h(s) {
  return String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}
function getAdmin(env) { return env.OWNER_TG_ID ? String(env.OWNER_TG_ID) : null; }
function contactButtons() {
  return { reply_markup: { inline_keyboard: [
    [{ text: '✈️ مراسلة صاحب الخدمة على تليجرام', url: OWNER_TG_URL }],
    [{ text: '🟢 مراسلة صاحب الخدمة على واتساب', url: OWNER_WA_URL }]
  ] } };
}
function pagesKeyboard(env) {
  const base = siteBase(env);
  return { inline_keyboard: [[{ text: 'شاهد متجرا تجريبيا', url: base + '/demo' }]].concat(PAGE_LINKS.map(l => [{ text: l.title, url: base + l.path }])) };
}

async function notifyAdmin(env, text) {
  const admin = getAdmin(env);
  if (!admin) return;
  await tg(env, 'sendMessage', { chat_id: admin, text: text, parse_mode: 'HTML', disable_web_page_preview: true });
}

// ---------- state machine ----------
async function getState(env, userId) {
  const row = await env.DB.prepare('SELECT step, data, updated_at FROM bot_state WHERE telegram_user_id = ?').bind(userId).first();
  if (!row) return null;
  if (Date.now() - Date.parse(row.updated_at) > STATE_TTL_MS) {
    await clearState(env, userId);
    return null;
  }
  let data = {};
  try { data = JSON.parse(row.data || '{}'); } catch (e) { data = {}; }
  return { step: row.step, data: data };
}
async function setState(env, userId, step, data) {
  await env.DB.prepare(
    'INSERT INTO bot_state (telegram_user_id, step, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(telegram_user_id) DO UPDATE SET step = excluded.step, data = excluded.data, updated_at = excluded.updated_at'
  ).bind(userId, step, JSON.stringify(data || {}), new Date().toISOString()).run();
}
async function clearState(env, userId) {
  await env.DB.prepare('DELETE FROM bot_state WHERE telegram_user_id = ?').bind(userId).run();
}

// ---------- terms ----------
async function hasAccepted(env, userId) {
  const admin = getAdmin(env);
  if (admin && admin === userId) return true;
  const row = await env.DB.prepare('SELECT 1 AS ok FROM terms_accept WHERE telegram_user_id = ?').bind(userId).first();
  return !!row;
}
function askTerms(env, chatId) {
  const base = siteBase(env);
  const kb = [
    [{ text: 'شاهد متجرا تجريبيا', url: base + '/demo' }],
    [{ text: 'شروط الاستخدام', url: base + '/terms' }, { text: 'سياسة الخصوصية', url: base + '/privacy' }],
    [{ text: '✅ أوافق', callback_data: 'ta' }]
  ];
  return tg(env, 'sendMessage', { chat_id: chatId, text: '⚡ أهلا بك في فاست ماركت\n\nقبل البدء، اقرأ شروط الاستخدام وسياسة الخصوصية من الأزرار أدناه، ثم اضغط "أوافق" للمتابعة.', reply_markup: { inline_keyboard: kb } });
}

// ---------- entry ----------
export async function handleUpdate(env, update) {
  if (update.callback_query) {
    const cq = update.callback_query;
    const cm = cq.message;
    if (!cm || !cm.chat || (cm.chat.type && cm.chat.type !== 'private')) return;
    await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id });
    const userId = String(cq.from.id);
    if ((cq.data || '') === 'ta') {
      await env.DB.prepare('INSERT OR IGNORE INTO terms_accept (telegram_user_id, accepted_at) VALUES (?, ?)').bind(userId, new Date().toISOString()).run();
      await edit(env, cm.chat.id, cm.message_id, '✅ تم تسجيل موافقتك على الشروط');
      return welcome(env, cm.chat.id, userId);
    }
    if (!(await hasAccepted(env, userId))) return askTerms(env, cm.chat.id);
    return handleCallback(env, cq);
  }

  const msg = update.message;
  if (!msg || !msg.from) return;
  if (msg.chat && msg.chat.type && msg.chat.type !== 'private') return;
  const chatId = msg.chat.id;
  const userId = String(msg.from.id);
  const text = (msg.text || '').trim();

  if (/^\/(about|privacy|terms|contact)(@\w+)?$/.test(text)) {
    if (text.startsWith('/about')) return tg(env, 'sendMessage', { chat_id: chatId, text: aboutBotHtml(siteBase(env)), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: pagesKeyboard(env) });
    return tg(env, 'sendMessage', { chat_id: chatId, text: '📄 صفحات الخدمة\n\nتعرف على الخدمة، واقرأ سياسة الخصوصية والشروط، أو تواصل معنا.', reply_markup: pagesKeyboard(env) });
  }
  if (!(await hasAccepted(env, userId))) return askTerms(env, chatId);

  if (msg.photo && msg.photo.length) return handlePhoto(env, msg, userId);
  if (!msg.text) return;

  if (text.startsWith('/start')) return welcome(env, chatId, userId);
  if (text === '/help') return welcome(env, chatId, userId);
  if (text === '/cancel') {
    await clearState(env, userId);
    return tg(env, 'sendMessage', { chat_id: chatId, text: 'تم الإلغاء.' });
  }
  if (text === '/newshop') return cmdNewShop(env, chatId, userId);
  if (text === '/add' || text === '/additem') return cmdAdd(env, chatId, userId);
  if (text === '/products' || text === '/items') return cmdProducts(env, chatId, userId);
  if (text === '/settings') return cmdSettings(env, chatId, userId);
  if (text === '/link' || text === '/qr') return cmdLink(env, chatId, userId);
  if (text === '/orders') return cmdOrders(env, chatId, userId);
  if (text === '/orderslink') return cmdOrdersLink(env, chatId, userId);
  if (text === '/delivery') return cmdDelivery(env, chatId, userId);
  if (text === '/list') return cmdList(env, chatId, userId);
  if (text.startsWith('/del ')) return cmdDel(env, chatId, userId, text);
  if (text.startsWith('/unlist ')) return cmdListed(env, chatId, userId, text, 0);
  if (text.startsWith('/relist ')) return cmdListed(env, chatId, userId, text, 1);
  if (text.startsWith('/paid ')) return cmdPaid(env, chatId, userId, text, 1);
  if (text.startsWith('/free ')) return cmdPaid(env, chatId, userId, text, 0);

  const st = await getState(env, userId);
  if (st) return handleStep(env, chatId, userId, text, st, msg);
  return tg(env, 'sendMessage', { chat_id: chatId, text: 'أرسل /help لعرض الأوامر، أو /newshop لإنشاء متجرك.' });
}

function displayName(from) {
  const n = [from.first_name, from.last_name].filter(Boolean).join(' ').trim();
  return n || from.username || String(from.id);
}

// ---------- welcome ----------
async function welcome(env, chatId, userId) {
  const admin = getAdmin(env);
  if (admin === userId) {
    const { results } = await env.DB.prepare(
      `SELECT s.slug, s.name, s.listed, s.paid, s.telegram_user_id,
              (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.active = 1) AS items
       FROM shops s ORDER BY s.created_at DESC`
    ).all();
    return tg(env, 'sendMessage', {
      chat_id: chatId, parse_mode: 'HTML', disable_web_page_preview: true,
      text: [
        '👋 أهلا بك يا مالك فاست ماركت',
        '',
        '🏪 المتاجر: ' + results.length,
        '',
        'أوامر صاحب الخدمة:',
        '/list: كل المتاجر وتفاصيلها',
        '/del slug: حذف متجر نهائيا (بتأكيد)',
        '/unlist slug: إخفاء متجر من القائمة العامة',
        '/relist slug: إعادة إظهاره',
        '/paid slug: تفعيل اشتراك متجر (صفحته بدون إعلانات)',
        '/free slug: إلغاء الاشتراك (ترجع الإعلانات)',
        '',
        'أوامر صاحب المتجر تعمل لحسابك أيضا: /newshop /add /products /settings /link /orders /orderslink',
        '/help: عرض هذه القائمة في أي وقت'
      ].join('\n')
    });
  }
  const shop = await env.DB.prepare('SELECT id, slug, name, currency, paid FROM shops WHERE telegram_user_id = ? ORDER BY id LIMIT 1').bind(userId).first();
  if (shop) {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM products WHERE shop_id = ? AND active = 1').bind(shop.id).first();
    return tg(env, 'sendMessage', {
      chat_id: chatId, parse_mode: 'HTML', disable_web_page_preview: true,
      text: [
        '👋 أهلا بك',
        'متجرك: <b>' + h(shop.name) + '</b> (' + ((n && n.n) || 0) + ' منتج)',
        '🔗 ' + shopUrl(env, shop.slug),
        shop.paid ? '💳 الاشتراك: نشط (صفحتك بدون إعلانات)' : '💳 الاشتراك: غير نشط (صفحتك فيها إعلان صغير)',
        '',
        '/add: إضافة منتج',
        '/products: تعديل المنتجات وإخفاؤها وحذفها',
        '/settings: اسم المتجر ووصفه وشعاره ورقم واتساب',
        '/link: رابط المتجر ورمز QR',
        '/orders: آخر الطلبات',
        '/orderslink: رابط صفحة الطلبات في المتصفح',
        '/delivery: طرق التسليم وأجرتها',
        '⚠️ البلاغ عن عميل: زرار تحت رسالة الطلب',
        '/help: هذه القائمة'
      ].join('\n'),
      reply_markup: { inline_keyboard: [
        [{ text: '🔗 رابط متجري و QR', url: siteBase(env) + '/qr/' + shop.slug }],
        [{ text: '➕ إضافة منتج', callback_data: 'new:product' }]
      ] }
    });
  }
  return tg(env, 'sendMessage', {
    chat_id: chatId, parse_mode: 'HTML', disable_web_page_preview: true,
    text: [
      '⚡ أهلا بك في فاست ماركت',
      'متجر صغير من هاتفك: اعرض منتجاتك وأسعارها في صفحة تفتح من رابط أو رمز QR، وتصل طلبات الزبائن إلى تليجرام بكل تفاصيلها.',
      '',
      '🚀 ابدأ الآن:',
      '1. أرسل /newshop لإنشاء متجرك وتختار اسمه ورابطه.',
      '2. أضف منتجاتك بأمر /add.',
      '3. خذ رابط متجرك و QR من /link وانشرهما لزبائنك.'
    ].join('\n'),
    reply_markup: { inline_keyboard: [
      [{ text: '🏪 إنشاء متجري الآن', callback_data: 'new:shop' }],
      [{ text: 'شاهد متجرا تجريبيا', url: siteBase(env) + '/demo' }]
    ] }
  });
}

// ---------- shop creation ----------
async function cmdNewShop(env, chatId, userId) {
  const shop = await env.DB.prepare('SELECT slug, name FROM shops WHERE telegram_user_id = ?').bind(userId).first();
  if (shop) {
    return tg(env, 'sendMessage', { chat_id: chatId, text: 'لديك متجر بالفعل: ' + shop.name + '\n🔗 ' + shopUrl(env, shop.slug) + '\n\nلتعديل منتجاته: /products' });
  }
  await setState(env, userId, 'shop_name', {});
  return tg(env, 'sendMessage', { chat_id: chatId, text: '🏪 ما اسم متجرك؟\n\nاكتب الاسم كما تريد أن يراه الزبون، مثل: بقالة النور.', reply_markup: { inline_keyboard: [[{ text: 'إلغاء', callback_data: 'flow:cancel' }]] } });
}

async function askSlug(env, chatId, userId, name) {
  await setState(env, userId, 'shop_slug', { name: name });
  return tg(env, 'sendMessage', {
    chat_id: chatId,
    text: '🔗 اختر رابط متجرك: حروف إنجليزية صغيرة وأرقام وشرطات، مثل: elnoor-market\n\nسيصبح الرابط: ' + siteBase(env) + '/s/الرابط',
    reply_markup: { inline_keyboard: [[{ text: 'اختر لي رابطا تلقائيا', callback_data: 'skip:slug' }], [{ text: 'إلغاء', callback_data: 'flow:cancel' }]] }
  });
}

function randomSlug() {
  const A = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = crypto.getRandomValues(new Uint8Array(6));
  let s = '';
  for (let i = 0; i < b.length; i++) s += A[b[i] % A.length];
  return 'shop-' + s;
}

async function createShop(env, chatId, userId, from, name, slug) {
  if (RESERVED.has(slug) || slug.startsWith('fast-market') || slug.startsWith('fastmarket')) {
    return tg(env, 'sendMessage', { chat_id: chatId, text: 'هذا الرابط محجوز. اختر رابطا آخر.' });
  }
  const taken = await env.DB.prepare('SELECT 1 AS x FROM shops WHERE slug = ?').bind(slug).first();
  if (taken) return tg(env, 'sendMessage', { chat_id: chatId, text: 'هذا الرابط مستخدم بالفعل. اختر رابطا آخر.' });
  const now = new Date().toISOString();
  const ins = await env.DB.prepare('INSERT INTO shops (slug, name, telegram_user_id, created_at) VALUES (?, ?, ?, ?)').bind(slug, name, userId, now).run();
  await clearState(env, userId);
  const shopId = ins.meta && ins.meta.last_row_id;
  await notifyAdmin(env, '🏪 متجر جديد: <b>' + h(name) + '</b>\n' + siteBase(env) + '/s/' + slug + '\nصاحبه: ' + h(displayName(from || {})) + ' (' + userId + ')');
  return tg(env, 'sendMessage', {
    chat_id: chatId, parse_mode: 'HTML', disable_web_page_preview: true,
    text: [
      '✅ تم إنشاء متجرك',
      'الاسم: <b>' + h(name) + '</b>',
      'الرابط: ' + shopUrl(env, slug),
      '',
      'الخطوة التالية: أضف أول منتج بأمر /add.',
      'المتجر يظهر للزبائن بعد إضافة أول منتج.'
    ].join('\n'),
    reply_markup: { inline_keyboard: [
      [{ text: '➕ إضافة منتج', callback_data: 'new:product' }],
      [{ text: '🔗 رابط المتجر و QR', url: siteBase(env) + '/qr/' + slug }]
    ] }
  });
}

// ---------- products ----------
async function myShop(env, userId) {
  return env.DB.prepare('SELECT * FROM shops WHERE telegram_user_id = ? ORDER BY id LIMIT 1').bind(userId).first();
}

async function cmdAdd(env, chatId, userId) {
  const shop = await myShop(env, userId);
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'أنشئ متجرك أولا بأمر /newshop.' });
  await setState(env, userId, 'p_name', { shop_id: shop.id });
  return tg(env, 'sendMessage', { chat_id: chatId, text: '🛍 ما اسم المنتج؟\n\nمثال: طماطم (كيلو).', reply_markup: { inline_keyboard: [[{ text: 'إلغاء', callback_data: 'flow:cancel' }]] } });
}

async function askProductPrice(env, chatId, userId, data) {
  await setState(env, userId, 'p_price', data);
  return tg(env, 'sendMessage', {
    chat_id: chatId,
    text: '💰 ما سعر "' + data.name + '"؟\n\nاكتب الرقم فقط، مثل: 25',
    reply_markup: { inline_keyboard: [[{ text: 'إلغاء', callback_data: 'flow:cancel' }]] }
  });
}

async function askProductPhoto(env, chatId, userId, data) {
  await setState(env, userId, 'p_photo', data);
  return tg(env, 'sendMessage', {
    chat_id: chatId,
    text: '📷 أرسل صورة "' + data.name + '" الآن، أو تخطها.\n\nالصور تخضع لإدارة تليجرام ولسنا طرفا في تخزينها؛ دورنا يقتصر على إظهارها أو إخفائها عن صفحاتنا.',
    reply_markup: { inline_keyboard: [[{ text: 'تخطي الصورة', callback_data: 'skip:photo' }], [{ text: 'إلغاء', callback_data: 'flow:cancel' }]] }
  });
}

async function saveProduct(env, chatId, userId, data, fileId) {
  const shop = await env.DB.prepare('SELECT id FROM shops WHERE id = ? AND telegram_user_id = ?').bind(data.shop_id, userId).first();
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'لم أجد متجرك. أرسل /newshop.' });
  const sort = await env.DB.prepare('SELECT COALESCE(MAX(sort), 0) + 1 AS s FROM products WHERE shop_id = ?').bind(shop.id).first();
  await env.DB.prepare('INSERT INTO products (shop_id, name, price, image_file_id, active, sort, created_at) VALUES (?, ?, ?, ?, 1, ?, ?)')
    .bind(shop.id, data.name, data.price, fileId || null, (sort && sort.s) || 1, new Date().toISOString()).run();
  await clearState(env, userId);
  const shopRow = await env.DB.prepare('SELECT slug, currency FROM shops WHERE id = ?').bind(shop.id).first();
  return tg(env, 'sendMessage', {
    chat_id: chatId, parse_mode: 'HTML',
    text: '✅ تمت إضافة <b>' + h(data.name) + '</b> — ' + formatPrice(data.price, shopRow.currency) + (fileId ? ' مع الصورة' : ' بدون صورة'),
    reply_markup: { inline_keyboard: [
      [{ text: '➕ منتج آخر', callback_data: 'new:product' }],
      [{ text: '🔗 رابط المتجر و QR', url: siteBase(env) + '/qr/' + shopRow.slug }]
    ] }
  });
}

async function handlePhoto(env, msg, userId) {
  const st = await getState(env, userId);
  if (!st) return tg(env, 'sendMessage', { chat_id: msg.chat.id, text: 'لا توجد خطوة تنتظر صورة الآن. لإضافة منتج أرسل /add.' });
  const fileId = msg.photo[msg.photo.length - 1].file_id;
  if (st.step === 'p_photo') {
    return saveProduct(env, msg.chat.id, userId, st.data, fileId);
  }
  if (st.step === 'edit_photo') {
    const shop = await myShop(env, userId);
    const p = shop && await env.DB.prepare('SELECT id, name FROM products WHERE id = ? AND shop_id = ?').bind(st.data.product_id, shop.id).first();
    if (!p) { await clearState(env, userId); return tg(env, 'sendMessage', { chat_id: msg.chat.id, text: 'لم أجد المنتج.' }); }
    await env.DB.prepare('UPDATE products SET image_file_id = ? WHERE id = ?').bind(fileId, p.id).run();
    await clearState(env, userId);
    return tg(env, 'sendMessage', { chat_id: msg.chat.id, text: '✅ تم تحديث صورة ' + p.name });
  }
  if (st.step === 'logo') {
    const shop = await myShop(env, userId);
    if (!shop) { await clearState(env, userId); return tg(env, 'sendMessage', { chat_id: msg.chat.id, text: 'لم أجد متجرك.' }); }
    await env.DB.prepare('UPDATE shops SET logo_file_id = ? WHERE id = ?').bind(fileId, shop.id).run();
    await clearState(env, userId);
    return tg(env, 'sendMessage', { chat_id: msg.chat.id, text: '✅ تم تحديث شعار المتجر.' });
  }
  return tg(env, 'sendMessage', { chat_id: msg.chat.id, text: 'لا توجد خطوة تنتظر صورة الآن. لإضافة منتج أرسل /add.' });
}

async function cmdProducts(env, chatId, userId) {
  const shop = await myShop(env, userId);
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'أنشئ متجرك أولا بأمر /newshop.' });
  const { results } = await env.DB.prepare('SELECT id, name, price, active, image_file_id FROM products WHERE shop_id = ? ORDER BY sort, id').bind(shop.id).all();
  if (!results.length) {
    return tg(env, 'sendMessage', { chat_id: chatId, text: 'لا توجد منتجات بعد.', reply_markup: { inline_keyboard: [[{ text: '➕ إضافة منتج', callback_data: 'new:product' }]] } });
  }
  const rows = results.map(p => [{
    text: (p.active ? '' : '⏸ ') + p.name + ' — ' + formatPrice(p.price, shop.currency) + (p.image_file_id ? ' 📷' : ''),
    callback_data: 'p:' + p.id
  }]);
  rows.push([{ text: '➕ إضافة منتج', callback_data: 'new:product' }]);
  return tg(env, 'sendMessage', { chat_id: chatId, text: '🛍 منتجاتك (' + results.length + ')\nاضغط على منتج لتعديله.', reply_markup: { inline_keyboard: rows } });
}

async function productMenu(env, chatId, userId, productId, messageId) {
  const shop = await myShop(env, userId);
  const p = shop && await env.DB.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?').bind(productId, shop.id).first();
  if (!p) return;
  const text = [
    '<b>' + h(p.name) + '</b>',
    'السعر: ' + formatPrice(p.price, shop.currency),
    'الحالة: ' + (p.active ? 'ظاهر للزبائن' : 'مخفي'),
    p.image_file_id ? 'الصورة: موجودة' : 'الصورة: لا توجد'
  ].join('\n');
  const kb = [
    [{ text: '✏️ تعديل الاسم', callback_data: 'pe:' + p.id + ':name' }, { text: '💰 تعديل السعر', callback_data: 'pe:' + p.id + ':price' }],
    [{ text: '📷 تغيير الصورة', callback_data: 'pe:' + p.id + ':photo' }, { text: p.active ? '⏸ إخفاء' : '▶️ إظهار', callback_data: 'pe:' + p.id + ':toggle' }],
    [{ text: '🗑 حذف', callback_data: 'pe:' + p.id + ':del' }],
    [{ text: '⬅️ رجوع إلى المنتجات', callback_data: 'menu:products' }]
  ];
  return edit(env, chatId, messageId, text, { inline_keyboard: kb });
}

async function cmdSettings(env, chatId, userId) {
  const shop = await myShop(env, userId);
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'أنشئ متجرك أولا بأمر /newshop.' });
  const text = [
    '⚙️ إعدادات المتجر',
    'الاسم: ' + shop.name,
    'الوصف: ' + (shop.tagline || 'لا يوجد'),
    'واتساب: ' + (shop.whatsapp || 'لا يوجد'),
    'الشعار: ' + (shop.logo_file_id ? 'موجود' : 'لا يوجد')
  ].join('\n');
  const kb = [
    [{ text: 'اسم المتجر', callback_data: 'st:name' }, { text: 'الوصف', callback_data: 'st:tagline' }],
    [{ text: 'الشعار (صورة)', callback_data: 'st:logo' }, { text: 'رقم واتساب', callback_data: 'st:wa' }]
  ];
  return tg(env, 'sendMessage', { chat_id: chatId, text: text, reply_markup: { inline_keyboard: kb } });
}

async function cmdLink(env, chatId, userId) {
  const shop = await myShop(env, userId);
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'أنشئ متجرك أولا بأمر /newshop.' });
  const url = shopUrl(env, shop.slug);
  return tg(env, 'sendMessage', {
    chat_id: chatId, parse_mode: 'HTML', disable_web_page_preview: true,
    text: '🔗 رابط متجرك:\n' + url + '\n\nاطبعه أو انشره، أو اعرض رمز QR من الزر أدناه.',
    reply_markup: { inline_keyboard: [[{ text: '📱 عرض رمز QR', url: siteBase(env) + '/qr/' + shop.slug }]] }
  });
}

async function cmdOrders(env, chatId, userId) {
  const shop = await myShop(env, userId);
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'أنشئ متجرك أولا بأمر /newshop.' });
  const link = await ordersPageLink(env.DB, shop, siteBase(env));
  const kb = { inline_keyboard: [[{ text: '🌐 صفحة الطلبات', url: link }]] };
  await trimOldOrders(env.DB, shop.id);
  const { results } = await env.DB.prepare("SELECT code, customer_name, phone, total, status, created_at FROM orders WHERE shop_id = ? AND datetime(created_at) >= datetime('now', '-7 days') ORDER BY id DESC LIMIT 10").bind(shop.id).all();
  if (!results.length) return tg(env, 'sendMessage', { chat_id: chatId, text: 'لا توجد طلبات بعد.\n\nصفحة الطلبات جاهزة، وتفتح من الزر أدناه.', reply_markup: kb });
  const st = { new: 'جديد', done: 'تم التسليم', canceled: 'ملغي' };
  const lines = results.map(o => o.code + ' · ' + (st[o.status] || o.status) + ' · ' + o.customer_name + ' · ' + formatPrice(o.total, shop.currency));
  return tg(env, 'sendMessage', { chat_id: chatId, text: '🧾 آخر الطلبات\n\n' + lines.join('\n') + '\n\nكل الطلبات وتفاصيل الزبائن من صفحة الطلبات:', reply_markup: kb });
}

// The private link to the orders page. The link is the key to the shop's orders, so the
// bot only sends it in the owner's own private chat and can replace it on demand.
async function cmdOrdersLink(env, chatId, userId) {
  const shop = await myShop(env, userId);
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'أنشئ متجرك أولا بأمر /newshop.' });
  const link = await ordersPageLink(env.DB, shop, siteBase(env));
  return tg(env, 'sendMessage', {
    chat_id: chatId, parse_mode: 'HTML', disable_web_page_preview: true,
    text: '🌐 صفحة الطلبات\n' + link + '\n\nتفتح من المتصفح وتقرأ منها كل الطلبات وتفاصيل الزبائن بدون تليجرام.\n\n⚠️ هذا الرابط مفتاح متجرك: من معه يرى الطلبات. لا ترسله لأحد، وإذا تسرب فاضغط الزر لصنع رابط جديد يوقف القديم.',
    reply_markup: { inline_keyboard: [[{ text: '🔁 رابط جديد', callback_data: 'ol:rotate' }]] }
  });
}

// ---------- owner commands ----------
async function cmdList(env, chatId, userId) {
  if (getAdmin(env) !== userId) return tg(env, 'sendMessage', { chat_id: chatId, text: '🔒 هذا الأمر لصاحب الخدمة فقط.', ...contactButtons() });
  const { results } = await env.DB.prepare(
    `SELECT s.slug, s.name, s.listed, s.telegram_user_id,
            (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.active = 1) AS items,
            (SELECT COUNT(*) FROM orders o WHERE o.shop_id = s.id) AS orders
     FROM shops s ORDER BY s.created_at DESC`
  ).all();
  if (!results.length) return tg(env, 'sendMessage', { chat_id: chatId, text: 'لا توجد متاجر بعد.' });
  const lines = results.map(s => (s.listed ? '• ' : '⏸ ') + s.name + ' (' + s.slug + ') · ' + s.items + ' منتج · ' + s.orders + ' طلب' + (s.paid ? ' · مشترك' : ''));
  return tg(env, 'sendMessage', { chat_id: chatId, text: '🏪 المتاجر (' + results.length + ')\n\n' + lines.join('\n') });
}

async function cmdDel(env, chatId, userId, text) {
  if (getAdmin(env) !== userId) return tg(env, 'sendMessage', { chat_id: chatId, text: '🔒 هذا الأمر لصاحب الخدمة فقط.', ...contactButtons() });
  const slug = cleanText(text.split(/\s+/)[1] || '', 60);
  const shop = await env.DB.prepare('SELECT id, name FROM shops WHERE slug = ?').bind(slug).first();
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'لا يوجد متجر بهذا الرابط.' });
  return tg(env, 'sendMessage', {
    chat_id: chatId, text: 'حذف متجر "' + shop.name + '" وكل منتجاته وطلباته نهائيا؟',
    reply_markup: { inline_keyboard: [[{ text: 'نعم، احذف', callback_data: 'del:' + shop.id }, { text: 'إلغاء', callback_data: 'flow:cancel' }]] }
  });
}

async function cmdListed(env, chatId, userId, text, listed) {
  if (getAdmin(env) !== userId) return tg(env, 'sendMessage', { chat_id: chatId, text: '🔒 هذا الأمر لصاحب الخدمة فقط.', ...contactButtons() });
  const slug = cleanText(text.split(/\s+/)[1] || '', 60);
  const shop = await env.DB.prepare('SELECT id, name FROM shops WHERE slug = ?').bind(slug).first();
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'لا يوجد متجر بهذا الرابط.' });
  await env.DB.prepare('UPDATE shops SET listed = ? WHERE id = ?').bind(listed, shop.id).run();
  return tg(env, 'sendMessage', { chat_id: chatId, text: listed ? 'تم إظهار متجر ' + shop.name + ' في القائمة.' : 'تم إخفاء متجر ' + shop.name + ' من القائمة.' });
}

// ---------- steps ----------
async function handleStep(env, chatId, userId, text, st, msg) {
  if (st.step === 'shop_name') {
    const name = cleanText(text, 60);
    if (name.length < 2) return tg(env, 'sendMessage', { chat_id: chatId, text: 'الاسم قصير جدا. اكتب اسما من حرفين على الأقل.' });
    return askSlug(env, chatId, userId, name);
  }
  if (st.step === 'shop_slug') {
    const slug = cleanText(text, 40).toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (slug.length < 2) return tg(env, 'sendMessage', { chat_id: chatId, text: 'الرابط يجب أن يكون حروفا إنجليزية أو أرقاما، حرفان على الأقل.' });
    return createShop(env, chatId, userId, msg.from, st.data.name, slug);
  }
  if (st.step === 'p_name') {
    const name = cleanText(text, 80);
    if (name.length < 2) return tg(env, 'sendMessage', { chat_id: chatId, text: 'اسم المنتج قصير جدا.' });
    return askProductPrice(env, chatId, userId, { shop_id: st.data.shop_id, name: name });
  }
  if (st.step === 'p_price') {
    const p = parsePrice(text);
    if (!p.ok) return tg(env, 'sendMessage', { chat_id: chatId, text: 'السعر غير صحيح. اكتب رقما أكبر من صفر، مثل: 25' });
    return askProductPhoto(env, chatId, userId, { shop_id: st.data.shop_id, name: st.data.name, price: p.value });
  }
  if (st.step === 'edit_name') {
    const name = cleanText(text, 80);
    if (name.length < 2) return tg(env, 'sendMessage', { chat_id: chatId, text: 'الاسم قصير جدا.' });
    const shop = await myShop(env, userId);
    await env.DB.prepare('UPDATE products SET name = ? WHERE id = ? AND shop_id = ?').bind(name, st.data.product_id, shop.id).run();
    await clearState(env, userId);
    return tg(env, 'sendMessage', { chat_id: chatId, text: '✅ تم تحديث الاسم إلى ' + name });
  }
  if (st.step === 'edit_price') {
    const p = parsePrice(text);
    if (!p.ok) return tg(env, 'sendMessage', { chat_id: chatId, text: 'السعر غير صحيح. اكتب رقما أكبر من صفر.' });
    const shop = await myShop(env, userId);
    await env.DB.prepare('UPDATE products SET price = ? WHERE id = ? AND shop_id = ?').bind(p.value, st.data.product_id, shop.id).run();
    await clearState(env, userId);
    return tg(env, 'sendMessage', { chat_id: chatId, text: '✅ تم تحديث السعر إلى ' + formatPrice(p.value, shop.currency) });
  }
  if (st.step === 'dm_name') {
    const name = String(text).trim().slice(0, 40);
    if (name.length < 2) return tg(env, 'sendMessage', { chat_id: chatId, text: 'اكتب اسما أوضح (حرفين على الأقل).' });
    await setState(env, userId, 'dm_fee', { shop_id: st.data.shop_id, name: name });
    return tg(env, 'sendMessage', { chat_id: chatId, text: 'اكتب أجرة «' + name + '» بالجنيه. اكتب 0 لو مجاني:' });
  }
  if (st.step === 'dm_fee') {
    const fee = parseFee(text);
    if (fee === null) return tg(env, 'sendMessage', { chat_id: chatId, text: 'اكتب رقما بالأرقام، مثل 25 أو 0.' });
    await clearState(env, userId);
    await env.DB.prepare('INSERT INTO delivery_methods (shop_id, name, fee, created_at) VALUES (?, ?, ?, ?)').bind(st.data.shop_id, st.data.name, fee, new Date().toISOString()).run();
    return cmdDelivery(env, chatId, userId);
  }
  if (st.step === 'dm_edit') {
    const parts = String(text).split('|').map(x => x.trim());
    const name = (parts[0] || '').slice(0, 40);
    const fee = parseFee(parts[1] || '');
    if (name.length < 2 || fee === null) return tg(env, 'sendMessage', { chat_id: chatId, text: 'اكتبها كده: الاسم | الأجرة، مثل:\nتوصيل داخل المدينة | 25' });
    await clearState(env, userId);
    await env.DB.prepare('UPDATE delivery_methods SET name = ?, fee = ? WHERE id = ? AND shop_id = ?').bind(name, fee, st.data.id, st.data.shop_id).run();
    return cmdDelivery(env, chatId, userId);
  }

  if (st.step === 'set_field') {
    const shop = await myShop(env, userId);
    const v = cleanText(text, st.data.field === 'tagline' ? 120 : 60);
    if (st.data.field === 'name') {
      if (v.length < 2) return tg(env, 'sendMessage', { chat_id: chatId, text: 'الاسم قصير جدا.' });
      await env.DB.prepare('UPDATE shops SET name = ? WHERE id = ?').bind(v, shop.id).run();
    } else if (st.data.field === 'tagline') {
      await env.DB.prepare('UPDATE shops SET tagline = ? WHERE id = ?').bind(v || null, shop.id).run();
    } else if (st.data.field === 'whatsapp') {
      const digits = v.replace(/[^0-9]/g, '');
      if (v && (digits.length < 8 || digits.length > 15)) return tg(env, 'sendMessage', { chat_id: chatId, text: 'رقم غير صحيح. اكتب الرقم مع كود الدولة، مثل 201234567890.' });
      await env.DB.prepare('UPDATE shops SET whatsapp = ? WHERE id = ?').bind(digits || null, shop.id).run();
    }
    await clearState(env, userId);
    return tg(env, 'sendMessage', { chat_id: chatId, text: '✅ تم الحفظ. /settings لعرض الإعدادات.' });
  }
  await clearState(env, userId);
  return tg(env, 'sendMessage', { chat_id: chatId, text: 'انتهت الخطوة. /help للأوامر.' });
}

// ---------- callbacks ----------
// Mark a shop paid (paid = 1) or back to free (paid = 0). Owner only.
// Payment is collected by hand outside the product; this only flips the state.
async function cmdPaid(env, chatId, userId, text, paid) {
  if (getAdmin(env) !== userId) return tg(env, 'sendMessage', { chat_id: chatId, text: '🔒 هذا الأمر لصاحب الخدمة فقط.', ...contactButtons() });
  const slug = cleanText(text.split(/\s+/)[1] || '', 60);
  if (!slug) return tg(env, 'sendMessage', { chat_id: chatId, text: (paid ? '/paid' : '/free') + ' يحتاج رابط المتجر. مثال: ' + (paid ? '/paid' : '/free') + ' demo-store' });
  const shop = await env.DB.prepare('SELECT id, name, slug FROM shops WHERE slug = ?').bind(slug).first();
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'لا يوجد متجر بهذا الرابط. /list يعرض كل المتاجر.' });
  await env.DB.prepare('UPDATE shops SET paid = ? WHERE id = ?').bind(paid, shop.id).run();
  return tg(env, 'sendMessage', {
    chat_id: chatId, parse_mode: 'HTML', disable_web_page_preview: true,
    text: paid
      ? '✅ تم تفعيل اشتراك <b>' + h(shop.name) + '</b>\nصفحته الآن بدون إعلان وبدون سطر created by.\n' + shopUrl(env, shop.slug)
      : 'تم إلغاء اشتراك <b>' + h(shop.name) + '</b>\nصفحته رجعت فيها إعلان صغير وسطر created by.\n' + shopUrl(env, shop.slug)
  });
}

async function handleCallback(env, cq) {
  const chatId = cq.message.chat.id;
  const messageId = cq.message.message_id;
  const userId = String(cq.from.id);
  const data = cq.data || '';

  if (data === 'ol:rotate') {
    return edit(env, chatId, messageId, 'صنع رابط جديد يوقف الرابط القديم فورا، وأي أحد كان معه الرابط القديم لن يفتح الصفحة بعدها.', { inline_keyboard: [[{ text: 'نعم، رابط جديد', callback_data: 'ol:rotok' }, { text: 'إلغاء', callback_data: 'ol:cancel' }]] });
  }
  if (data === 'ol:rotok') {
    const shop = await myShop(env, userId);
    if (!shop) return;
    await env.DB.prepare('UPDATE shops SET orders_token = NULL WHERE id = ?').bind(shop.id).run();
    const fresh = await myShop(env, userId);
    const link = await ordersPageLink(env.DB, fresh, siteBase(env));
    return edit(env, chatId, messageId, '✅ رابط جديد:\n' + link + '\n\nالرابط القديم لم يعد يعمل.', null);
  }
  if (data === 'ol:cancel') return edit(env, chatId, messageId, 'تم الإلغاء. الرابط كما هو.');
  if (data === 'flow:cancel') {
    await clearState(env, userId);
    return edit(env, chatId, messageId, 'تم الإلغاء.');
  }
  if (data === 'new:shop') return cmdNewShop(env, chatId, userId);
  if (data === 'new:product') return cmdAdd(env, chatId, userId);
  if (data === 'menu:products') {
    await tg(env, 'deleteMessage', { chat_id: chatId, message_id: messageId });
    return cmdProducts(env, chatId, userId);
  }
  if (data === 'skip:slug') {
    const st = await getState(env, userId);
    if (!st || st.step !== 'shop_slug') return;
    return createShop(env, chatId, userId, cq.from, st.data.name, randomSlug());
  }
  if (data === 'skip:photo') {
    const st = await getState(env, userId);
    if (!st || st.step !== 'p_photo') return;
    return saveProduct(env, chatId, userId, st.data, null);
  }
  if (data.startsWith('p:')) return productMenu(env, chatId, userId, Number(data.slice(2)), messageId);

  if (data.startsWith('pe:')) {
    const [, idRaw, action] = data.split(':');
    const id = Number(idRaw);
    const shop = await myShop(env, userId);
    const p = shop && await env.DB.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?').bind(id, shop.id).first();
    if (!p) return;
    if (action === 'name') {
      await setState(env, userId, 'edit_name', { product_id: id });
      return edit(env, chatId, messageId, '✏️ اكتب الاسم الجديد لـ ' + p.name);
    }
    if (action === 'price') {
      await setState(env, userId, 'edit_price', { product_id: id });
      return edit(env, chatId, messageId, '💰 اكتب السعر الجديد لـ ' + p.name + ' (رقم فقط)');
    }
    if (action === 'photo') {
      await setState(env, userId, 'edit_photo', { product_id: id });
      return edit(env, chatId, messageId, '📷 أرسل الصورة الجديدة لـ ' + p.name + '.');
    }
    if (action === 'toggle') {
      await env.DB.prepare('UPDATE products SET active = ? WHERE id = ?').bind(p.active ? 0 : 1, id).run();
      return productMenu(env, chatId, userId, id, messageId);
    }
    if (action === 'del') {
      return edit(env, chatId, messageId, 'حذف "' + p.name + '" نهائيا؟', { inline_keyboard: [[{ text: 'نعم، احذف', callback_data: 'pe:' + id + ':delok' }, { text: 'رجوع', callback_data: 'p:' + id }]] });
    }
    if (action === 'delok') {
      await env.DB.prepare('DELETE FROM products WHERE id = ? AND shop_id = ?').bind(id, shop.id).run();
      return edit(env, chatId, messageId, '🗑 تم حذف ' + p.name + '.');
    }
  }

  if (data.startsWith('st:')) {
    const field = data.slice(3);
    const shop = await myShop(env, userId);
    if (!shop) return;
    if (field === 'logo') {
      await setState(env, userId, 'logo', { shop_id: shop.id });
      return edit(env, chatId, messageId, '📷 أرسل صورة شعار المتجر.');
    }
    await setState(env, userId, 'set_field', { shop_id: shop.id, field: field });
    const ask = field === 'name' ? 'اكتب اسم المتجر الجديد:' : field === 'tagline' ? 'اكتب وصفا قصيرا للمتجر (أو أرسل - لحذفه):' : 'اكتب رقم واتساب المتجر مع كود الدولة، مثل 201234567890 (أو أرسل - لحذفه):';
    return edit(env, chatId, messageId, ask);
  }

  if (data.startsWith('dm:')) {
    const shop = await myShop(env, userId);
    if (!shop) return;
    const [, act, idRaw] = data.split(':');
    const id = Number(idRaw);
    if (act === 'add') {
      await setState(env, userId, 'dm_name', { shop_id: shop.id });
      return edit(env, chatId, messageId, 'اكتب اسم طريقة التسليم، مثل: توصيل داخل المدينة');
    }
    if (act === 'd') {
      await env.DB.prepare('DELETE FROM delivery_methods WHERE id = ? AND shop_id = ?').bind(id, shop.id).run();
      return cmdDelivery(env, chatId, userId, messageId);
    }
    if (act === 'e') {
      const m = await env.DB.prepare('SELECT id, name, fee FROM delivery_methods WHERE id = ? AND shop_id = ?').bind(id, shop.id).first();
      if (!m) return cmdDelivery(env, chatId, userId, messageId);
      await setState(env, userId, 'dm_edit', { shop_id: shop.id, id: m.id });
      return edit(env, chatId, messageId, '✏️ ' + m.name + ' — ' + feeText(m.fee, shop.currency) + '\n\nاكتب الاسم والأجرة في سطر واحد، مثل:\nتوصيل داخل المدينة | 25\n(0 يعني مجاني)');
    }
  }

  // A merchant reports a customer of a real order. The report never blocks anything and
  // the customer never sees it: it only warns other merchants who get an order from the
  // same number, and it is cleared when the customer finishes an order elsewhere.
  if (data.startsWith('f:')) {
    const shop = await myShop(env, userId);
    if (!shop) return;
    const [, idRaw, reason] = data.split(':');
    const id = Number(idRaw);
    const order = await env.DB.prepare('SELECT id, code, phone, status FROM orders WHERE id = ? AND shop_id = ?').bind(id, shop.id).first();
    if (!order) return;
    if (order.status === 'canceled') {
      return tg(env, 'sendMessage', { chat_id: chatId, text: 'الطلب ' + order.code + ' ملغي، فمينفعش يتسجل عليه بلاغ.', disable_web_page_preview: true });
    }
    const phone = normPhone(order.phone);
    if (!reason) {
      const rows = Object.keys(FLAG_REASONS).map(k => [{ text: FLAG_REASONS[k], callback_data: 'f:' + id + ':' + k }]);
      return tg(env, 'sendMessage', {
        chat_id: chatId,
        text: '⚠️ بلاغ عن عميل الطلب ' + order.code + '\n\nاختار السبب. البلاغ بيظهر لأصحاب المتاجر التانية اللي بيوصلها طلب من نفس الرقم، ومش بيوقف أي طلب، والزبون مش بيشوفه.',
        reply_markup: { inline_keyboard: rows },
        disable_web_page_preview: true
      });
    }
    if (reason === 'back') return edit(env, chatId, messageId, 'تم الإلغاء. الطلب زي ما هو.', { inline_keyboard: [] });
    const r = await addFlag(env.DB, { shopId: shop.id, orderId: id, phone, reason });
    if (!r.ok) {
      const msg = r.why === 'exists'
        ? 'سجلت بلاغ قبل كده على نفس الرقم، ومينفعش أكتر من بلاغ من نفس المتجر.'
        : 'مش عارف أسجل البلاغ. جرب تاني.';
      return edit(env, chatId, messageId, msg, { inline_keyboard: [] });
    }
    const flag = await flagsForPhone(env.DB, phone);
    return edit(env, chatId, messageId,
      '✅ تم تسجيل بلاغ على العميل (' + FLAG_REASONS[reason] + ') للطلب ' + order.code + '.\n\n' + flagLine(flag) +
      '\n\nالعلامة بتظهر لأصحاب المتاجر التانية اللي بيوصلها طلب من نفس الرقم، وبتتشال لما العميل يخلص طلب عند متجر تاني أو بعد 6 شهور.',
      { inline_keyboard: [] });
  }

  if (data.startsWith('o:')) {
    const [, idRaw, action] = data.split(':');
    const id = Number(idRaw);
    const shop = await myShop(env, userId);
    const order = shop && await env.DB.prepare('SELECT id, code, status, phone FROM orders WHERE id = ? AND shop_id = ?').bind(id, shop.id).first();
    if (!order) return;
    // The customer cancelled this order from the shop page: it stays cancelled, and the
    // owner is told why instead of the button quietly marking it delivered.
    if (order.status === 'canceled' && action === 'done') {
      await tg(env, 'sendMessage', {
        chat_id: chatId,
        text: '❌ الطلب ' + order.code + ' ملغي من العميل قبل كده، فمينفعش يتعلم «تم التسليم». سايبه ملغي.',
        disable_web_page_preview: true
      });
      const kept = (cq.message.text || '').split('\n\n—')[0];
      return edit(env, chatId, messageId, kept + '\n\n— ❌ ملغي (من العميل)', null);
    }
    if (action === 'done' || action === 'cancel') {
      const status = action === 'done' ? 'done' : 'canceled';
      await env.DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind(status, id).run();
      // The customer did his part here, so the reports other shops made about him are
      // answered and go away. This shop's own report stays.
      if (action === 'done') await clearFlagsElsewhere(env.DB, normPhone(order.phone), shop.id);
      const label = status === 'done' ? '✅ تم التسليم' : '❌ ملغي';
      const body = (cq.message.text || '').split('\n\n—')[0];
      return edit(env, chatId, messageId, body + '\n\n— ' + label, null);
    }
  }

  if (data.startsWith('del:')) {
    if (getAdmin(env) !== userId) return;
    const id = Number(data.slice(4));
    const shop = await env.DB.prepare('SELECT id, name FROM shops WHERE id = ?').bind(id).first();
    if (!shop) return;
    await env.DB.prepare('DELETE FROM products WHERE shop_id = ?').bind(id).run();
    await env.DB.prepare('DELETE FROM orders WHERE shop_id = ?').bind(id).run();
    await env.DB.prepare('DELETE FROM shops WHERE id = ?').bind(id).run();
    return edit(env, chatId, messageId, '🗑 تم حذف متجر ' + shop.name + ' وكل بياناته.');
  }
}

// ---------- delivery methods ----------
// The ways a shop delivers, each with a fee (0 = free). A shop with no methods keeps the
// plain order page it always had, so nothing changes for it.
function feeText(fee, cur) {
  const f = Number(fee) || 0;
  return f > 0 ? (Math.round(f * 100) / 100) + ' ' + (cur || 'ج.م') : 'مجاني';
}

// Arabic-Indic digits typed on an Arabic keyboard are still digits.
function latinDigits(s) {
  return String(s || '').replace(/[\u0660-\u0669\u06F0-\u06F9]/g, c => String(c.charCodeAt(0) & 15));
}

function parseFee(text) {
  const t = latinDigits(text).replace(/[^0-9.]/g, '');
  if (!t) return null;
  const n = Number(t);
  if (!isFinite(n) || n < 0 || n > 100000) return null;
  return Math.round(n * 100) / 100;
}

async function cmdDelivery(env, chatId, userId, messageId) {
  const shop = await myShop(env, userId);
  if (!shop) return tg(env, 'sendMessage', { chat_id: chatId, text: 'اعمل متجرك أولا بالأمر /newshop.' });
  const { results } = await env.DB.prepare('SELECT id, name, fee FROM delivery_methods WHERE shop_id = ? AND active = 1 ORDER BY sort, id').bind(shop.id).all();
  const cur = shop.currency || 'ج.م';
  let text = '🚚 طرق التسليم\n\n';
  if (!results.length) {
    text += 'لسه مفيش طرق. من غير طرق، صفحة الطلب بتفضل زي ما هي بخانة العنوان الحر.\n\n';
  } else {
    text += 'العميل بيختار واحدة منها في صفحة الطلب، وأجرتها بتتضاف على إجمالي المنتجات:\n\n';
    results.forEach(m => { text += '• ' + m.name + ' — ' + feeText(m.fee, cur) + '\n'; });
    text += '\n';
  }
  const rows = results.map(m => ([
    { text: '✏️ ' + m.name, callback_data: 'dm:e:' + m.id },
    { text: '🗑', callback_data: 'dm:d:' + m.id }
  ]));
  rows.push([{ text: '➕ إضافة طريقة', callback_data: 'dm:add' }]);
  const kb = { inline_keyboard: rows };
  if (messageId) return edit(env, chatId, messageId, text, kb);
  return tg(env, 'sendMessage', { chat_id: chatId, text: text, reply_markup: kb, disable_web_page_preview: true });
}

function edit(env, chatId, messageId, text, markup) {
  const payload = { chat_id: chatId, message_id: messageId, text: text };
  if (markup !== null) payload.reply_markup = markup || { inline_keyboard: [] };
  return tg(env, 'editMessageText', payload);
}
