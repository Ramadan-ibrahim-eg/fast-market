// Order intake: the customer's cart arrives here, prices are recomputed from the
// database (never trusted from the browser), the captcha is checked, then the order
// is stored and sent to the shop owner on Telegram.
import { tg, shopUrl } from './telegram.js';
import { cleanText } from './sanitize.js';
import { formatPrice } from './price.js';
import { normPhone } from './phone.js';
import { flagsForPhone, flagLine } from './flags.js';

const JSONH = { 'content-type': 'application/json; charset=utf-8' };
const MAX_LINES = 40;
const MAX_QTY = 99;
const MAX_PER_HOUR = 40;

// Orders are kept for one week only: long enough to settle a dispute between a customer
// and the merchant, and nothing older is stored. Every delete is scoped by shop_id (or
// is the same age rule for all shops), so no shop's recent rows are ever touched.
export const RETENTION_SQL = "datetime(created_at) < datetime('now', '-7 days')";

export async function trimOldOrders(db, shopId) {
  try {
    await db.prepare('DELETE FROM orders WHERE shop_id = ? AND ' + RETENTION_SQL).bind(shopId).run();
  } catch (e) { /* a failed trim must never fail an order */ }
}

// Daily scheduled run: enforces the week for every shop, including shops that went quiet.
export async function trimAllOrders(db) {
  await db.prepare('DELETE FROM orders WHERE ' + RETENTION_SQL).run();
}

function out(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: JSONH }); }
function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function turnstileOk(env, token, ip) {
  // No secret configured means the captcha is off for this deployment.
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  try {
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET);
    form.append('response', token);
    if (ip) form.append('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const j = await r.json();
    return !!(j && j.success === true);
  } catch (e) { return false; }
}

// The order number the customer reads out and the merchant looks for: six digits,
// counting up from 000001 inside each shop, so nobody has to spell out letters.
function orderNumber(n) {
  return String(n).padStart(6, '0');
}

// Takes the shop's next number in one atomic step, so two orders arriving at the same
// moment can never end up with the same number.
async function nextOrderNumber(db, shopId) {
  const row = await db.prepare(
    'UPDATE shops SET order_no = COALESCE(order_no, 0) + 1 WHERE id = ? RETURNING order_no'
  ).bind(shopId).first();
  if (!row || !row.order_no) throw new Error('no order number');
  return orderNumber(row.order_no);
}

// A secret that goes with the order number to the customer's own browser. It is the
// only way to cancel that order later, so a number alone never gives anyone control of
// someone else's order.
function newCancelToken() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Same check as the webhook secret: compare in full, never stop at the first difference.
function sameToken(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function handleOrder(env, request) {
  const origin = new URL(request.url).origin;
  const o = request.headers.get('origin');
  if (o && o !== origin) return out({ error: 'forbidden' }, 403);
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return out({ error: 'bad_request' }, 400);
  const len = Number(request.headers.get('content-length') || 0);
  if (len > 8192) return out({ error: 'too_long' }, 413);
  let raw;
  try { raw = await request.text(); } catch (e) { return out({ error: 'bad_request' }, 400); }
  if (raw.length > 8192) return out({ error: 'too_long' }, 413);
  let b;
  try { b = JSON.parse(raw); } catch (e) { return out({ error: 'bad_request' }, 400); }
  if (!b || typeof b !== 'object') return out({ error: 'bad_request' }, 400);

  const slug = cleanText(typeof b.slug === 'string' ? b.slug : '', 60);
  const name = cleanText(typeof b.name === 'string' ? b.name : '', 60);
  const phone = normPhone(cleanText(typeof b.phone === 'string' ? b.phone : '', 24));
  const address = cleanText(typeof b.address === 'string' ? b.address : '', 300);
  const note = cleanText(typeof b.note === 'string' ? b.note : '', 200);
  const token = typeof b.token === 'string' ? b.token.slice(0, 2048) : '';
  const items = Array.isArray(b.items) ? b.items.slice(0, MAX_LINES) : [];

  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return out({ error: 'bad_request' }, 400);
  if (name.length < 2) return out({ error: 'invalid' }, 400);
  if (phone.replace(/[^0-9]/g, '').length < 7) return out({ error: 'invalid' }, 400);
  if (address.length < 5) return out({ error: 'invalid' }, 400);
  if (!items.length) return out({ error: 'invalid' }, 400);

  const shop = await env.DB.prepare('SELECT id, slug, name, currency, telegram_user_id, listed, demo FROM shops WHERE slug = ?').bind(slug).first();
  if (!shop || !shop.listed) return out({ error: 'closed' }, 400);
  // A demo shop has no manager: it never needs a Telegram account to take an order.
  if (!shop.demo && !shop.telegram_user_id) return out({ error: 'closed' }, 400);

  const { results: products } = await env.DB.prepare('SELECT id, name, price FROM products WHERE shop_id = ? AND active = 1').bind(shop.id).all();
  const byId = new Map(products.map(p => [p.id, p]));

  const lines = [];
  let total = 0;
  for (const it of items) {
    const id = Number(it && it.id);
    const qty = Math.min(MAX_QTY, Math.max(0, Math.floor(Number(it && it.qty) || 0)));
    const p = byId.get(id);
    if (!p || !qty) continue;
    lines.push({ name: p.name, price: p.price, qty });
    total += p.price * qty;
  }
  if (!lines.length) return out({ error: 'invalid' }, 400);
  total = Math.round(total * 100) / 100;

  if (!(await turnstileOk(env, token, request.headers.get('cf-connecting-ip')))) return out({ error: 'captcha' }, 400);

  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM orders WHERE shop_id = ? AND created_at >= datetime('now', '-1 hour')"
  ).bind(shop.id).first();
  if (recent && recent.n >= MAX_PER_HOUR) return out({ error: 'busy' }, 429);

  // Demo shop: the order is checked and priced like a real one, then dropped. Nothing is
  // stored and nothing is sent anywhere; the customer still sees the normal success screen.
  if (shop.demo) return out({ ok: true, code: orderNumber(1), url: shopUrl(env, shop.slug) });

  // Delivery: the customer picks one of the shop's methods. The fee is read here from
  // the database, never from the browser, and added to the total. A shop with no methods
  // takes orders exactly as before.
  const methodId = Number(b.method) || 0;
  const active = await env.DB.prepare('SELECT COUNT(*) AS n FROM delivery_methods WHERE shop_id = ? AND active = 1').bind(shop.id).first();
  const hasMethods = !!(active && active.n);
  let delivery = null;
  if (methodId) {
    delivery = await env.DB.prepare('SELECT name, fee FROM delivery_methods WHERE id = ? AND shop_id = ? AND active = 1').bind(methodId, shop.id).first();
    if (!delivery) return out({ error: 'invalid' }, 400);
  } else if (hasMethods) return out({ error: 'invalid' }, 400);
  const fee = delivery ? Math.round(Number(delivery.fee || 0) * 100) / 100 : 0;
  total = Math.round((total + fee) * 100) / 100;

  const code = await nextOrderNumber(env.DB, shop.id);
  const cancelToken = newCancelToken();
  const createdAt = new Date().toISOString();
  const itemsJson = JSON.stringify(lines);
  const ins = await env.DB.prepare(
    'INSERT INTO orders (shop_id, code, customer_name, phone, address, note, items_json, total, status, created_at, cancel_token, delivery_name, delivery_fee) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(shop.id, code, name, phone, address, note, itemsJson, total, 'new', createdAt, cancelToken, delivery ? delivery.name : null, fee).run();
  const orderId = ins.meta && ins.meta.last_row_id;

  // Drop this shop's orders older than a week. Runs even if the Telegram message fails.
  await trimOldOrders(env.DB, shop.id);

  const cur = shop.currency || 'ج.م';
  // A warning from other merchants about this number, if any. It never blocks the order
  // and the customer never sees it; it only tells the owner who is on the other side.
  const flagRow = flagLine(await flagsForPhone(env.DB, phone));
  const text = [
    '🛒 <b>طلب جديد</b> ' + code,
    '',
    '🏪 ' + escHtml(shop.name),
    '',
    '👤 الاسم: ' + escHtml(name),
    '📱 الهاتف: ' + escHtml(phone),
    flagRow || null,
    '📍 العنوان: ' + escHtml(address),
    delivery ? '🚚 التوصيل: ' + escHtml(delivery.name) + (fee ? ' — ' + formatPrice(fee, cur) : ' — مجاني') : null,
    note ? '📝 ملاحظات: ' + escHtml(note) : null,
    '',
    '<b>الطلب:</b>',
    lines.map(l => '• ' + l.qty + ' × ' + escHtml(l.name) + ' — ' + formatPrice(l.price * l.qty, cur)).filter(Boolean).join('\n'),
    '',
    '<b>الإجمالي: ' + formatPrice(total, cur) + '</b>'
  ].filter(l => l !== null).join('\n');

  let sent = false;
  try {
    const r = await tg(env, 'sendMessage', {
      chat_id: String(shop.telegram_user_id),
      text: text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: { inline_keyboard: [[
        { text: '✅ تم التسليم', callback_data: 'o:' + orderId + ':done' },
        { text: '❌ إلغاء', callback_data: 'o:' + orderId + ':cancel' }
      ], [
        { text: '⚠️ الإبلاغ عن العميل', callback_data: 'f:' + orderId }
      ]] }
    });
    sent = !!(r && r.ok);
  } catch (e) { sent = false; }

  if (!sent) {
    // Keep the order in the database so the owner can still see it, and tell the
    // customer it did not go through rather than claiming success.
    return out({ error: 'send_failed' }, 502);
  }
  return out({ ok: true, code: code, token: cancelToken, total: total, delivery: delivery ? delivery.name : '', fee: fee, url: shopUrl(env, shop.slug) });
}

// The customer cancels his own order from the shop page. The order number alone is not
// enough: the request must carry the secret that was handed to that customer's browser
// when the order was placed. A wrong or missing secret gets the same plain answer as a
// number that does not exist, so nothing about other people's orders can be learned.
export async function handleCancelOrder(env, request) {
  const origin = new URL(request.url).origin;
  const o = request.headers.get('origin');
  if (o && o !== origin) return out({ error: 'forbidden' }, 403);
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return out({ error: 'bad_request' }, 400);
  let raw;
  try { raw = await request.text(); } catch (e) { return out({ error: 'bad_request' }, 400); }
  if (raw.length > 2048) return out({ error: 'too_long' }, 413);
  let b;
  try { b = JSON.parse(raw); } catch (e) { return out({ error: 'bad_request' }, 400); }
  if (!b || typeof b !== 'object') return out({ error: 'bad_request' }, 400);

  const slug = cleanText(typeof b.slug === 'string' ? b.slug : '', 60);
  const code = cleanText(typeof b.code === 'string' ? b.code : '', 12);
  const token = typeof b.token === 'string' ? b.token.slice(0, 120) : '';
  if (!/^[a-z0-9-]{2,60}$/.test(slug) || !/^[0-9]{6,9}$/.test(code) || token.length < 20) return out({ error: 'invalid' }, 400);

  const row = await env.DB.prepare(
    'SELECT o.id, o.status, o.cancel_token, o.customer_name, o.phone, s.name AS shop_name, s.telegram_user_id, s.demo' +
    ' FROM orders o JOIN shops s ON s.id = o.shop_id WHERE s.slug = ? AND o.code = ?'
  ).bind(slug, code).first();
  if (!row || !row.cancel_token || !sameToken(row.cancel_token, token)) return out({ error: 'invalid' }, 400);

  if (row.status === 'canceled') return out({ ok: true, status: 'canceled' });
  if (row.status !== 'new') return out({ error: 'delivered' }, 409);

  // Mark it canceled first, in one conditional statement: two taps at the same moment
  // cannot both get through and send the owner two messages.
  const upd = await env.DB.prepare("UPDATE orders SET status = 'canceled' WHERE id = ? AND status = 'new'").bind(row.id).run();
  if (!upd.meta || !upd.meta.changes) {
    const now = await env.DB.prepare('SELECT status FROM orders WHERE id = ?').bind(row.id).first();
    if (now && now.status === 'canceled') return out({ ok: true, status: 'canceled' });
    return out({ error: 'delivered' }, 409);
  }

  // Tell the owner, with the order number and the customer's name. If Telegram refuses
  // the message, put the order back as it was: the customer is told it did not go
  // through rather than being told the shop was informed when it was not.
  let sent = false;
  try {
    const r = await tg(env, 'sendMessage', {
      chat_id: String(row.telegram_user_id),
      text: [
        '❌ <b>إلغاء طلب</b> ' + code,
        '',
        '🏪 ' + escHtml(row.shop_name),
        '',
        '👤 الاسم: ' + escHtml(row.customer_name),
        '📱 الهاتف: ' + escHtml(row.phone),
        '',
        'العميل لغى الطلب من صفحة المتجر.'
      ].join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true
    });
    sent = !!(r && r.ok);
  } catch (e) { sent = false; }

  if (!sent) {
    await env.DB.prepare("UPDATE orders SET status = 'new' WHERE id = ? AND status = 'canceled'").bind(row.id).run();
    return out({ error: 'send_failed' }, 502);
  }
  return out({ ok: true, status: 'canceled' });
}
