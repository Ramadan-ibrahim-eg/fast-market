// Static informational pages: about, privacy, terms, contact.
// Plain Arabic, and only statements that match what the service really does.
const OWNER_SITE = 'https://www.ramadan-ibrahim.workers.dev';
const OWNER_WA = 'https://wa.me/201550046769';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Open Graph and Twitter tags with the shared 1200x630 preview image (/og.png).
export function socialMeta(origin, title, desc, url) {
  const img = origin + '/og.png';
  return [
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="فاست ماركت">',
    '<meta property="og:title" content="' + esc(title) + '">',
    '<meta property="og:description" content="' + esc(desc) + '">',
    '<meta property="og:url" content="' + esc(url) + '">',
    '<meta property="og:image" content="' + esc(img) + '">',
    '<meta property="og:image:type" content="image/png">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="فاست ماركت: متجر صغير من هاتفك">',
    '<meta property="og:locale" content="ar_AR">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + esc(title) + '">',
    '<meta name="twitter:description" content="' + esc(desc) + '">',
    '<meta name="twitter:image" content="' + esc(img) + '">'
  ].join('\n');
}

export const PAGE_LINKS = [
  { path: '/about', title: 'عن الخدمة' },
  { path: '/privacy', title: 'سياسة الخصوصية' },
  { path: '/terms', title: 'شروط الاستخدام' },
  { path: '/contact', title: 'تواصل' }
];

// "created by Fast Market" footer credit, with the platform name as a link.
// Paid shops render their page without this line.
export function creditLine(origin) {
  const base = origin || 'https://fast-market.divct.workers.dev';
  return 'created by <a href="' + base + '/" style="color:inherit;text-decoration:inherit">Fast Market</a>';
}

export function footerLinks() {
  return PAGE_LINKS.map(l => '<a href="' + l.path + '" style="color:inherit;text-decoration:underline;display:inline-block;padding:10px 8px">' + esc(l.title) + '</a>').join('');
}

const LAST_UPDATE = 'ديسمبر 2026';

const PAGES = {
  '/about': {
    title: 'عن الخدمة',
    desc: 'فاست ماركت خدمة تتيح لأي متجر صغير عرض منتجاته وأسعارها، واستقبال الطلبات في تليجرام، من هاتفه.',
    body: [
      ['h2', 'ما هي فاست ماركت؟'],
      ['p', 'فاست ماركت خدمة تتيح لصاحب متجر صغير عرض منتجاته وأسعارها في صفحة تفتح من رابط أو رمز QR، ويستقبل طلبات الزبائن في تليجرام. بلا تطبيق، وبلا لوحة تحكم، وبلا تعقيد.'],
      ['p', '<a href="/demo">شاهد متجرا تجريبيا</a> لترى الشكل قبل أن تبدأ.'],
      ['h2', 'كيف تعمل؟'],
      ['ul', ['تفتح البوت على تليجرام وتنشئ متجرك بأمر واحد، فيصلك رابط متجرك ورمز QR جاهز للطباعة.', 'تضيف المنتجات من تليجرام: الاسم والسعر وصورة إن أردت، وتعدلها أو تخفيها في أي وقت.', 'الزبون يفتح رابط المتجر، يضيف ما يريد إلى السلة، ويكتب اسمه ورقمه وعنوانه.', 'قبل الإرسال يمر الزبون بتحقق بسيط يمنع الرسائل الآلية، ثم يصل الطلب إليك في تليجرام بكل تفاصيله.']],
      ['h2', 'ما لا تفعله الخدمة'],
      ['p', 'لا يوجد دفع أونلاين: الطلب يصل إلى المتجر كطلب، والمتجر يتواصل مع الزبون لتأكيد التفاصيل والدفع عند التسليم أو الاستلام.'],
      ['h2', 'حالة الخدمة'],
      ['p', 'الخدمة في مرحلة تجريبية. الاستخدام مجاني، والمتجر يمكن أن يكون مشتركا فتختفي الإعلانات من صفحته. قد تتغير بعض المزايا مع الوقت.'],
      ['h2', 'من يقف خلفها؟'],
      ['p', 'طورها رمضان إبراهيم. للتواصل افتح صفحة <a href="/contact">تواصل</a>.']
    ]
  },
  '/privacy': {
    title: 'سياسة الخصوصية',
    desc: 'ما البيانات التي يحفظها فاست ماركت، وما الذي لا يفعله، وكيف تطلب حذف بياناتك.',
    body: [
      ['p', 'آخر تحديث: ' + LAST_UPDATE + '. نكتب هنا ما تفعله الخدمة فعلا، بكلمات بسيطة.'],
      ['h2', 'ما الذي نحفظه؟'],
      ['ul', ['معرف حساب تليجرام واسم المستخدم (إن وجد) لصاحب المتجر، لنربط حسابه بمتجره.', 'بيانات المتجر والمنتجات التي يكتبها صاحب المتجر: اسم المتجر، الوصف، أسماء المنتجات وأسعارها، رقم واتساب إن أضافه.', 'معرفات الصور (file_id) الخاصة بصور المنتجات والشعار. الصور نفسها تبقى في تليجرام.', 'بيانات الطلبات: اسم الزبون ورقم هاتفه وعنوانه وملاحظاته، والمنتجات والكميات والإجمالي، ووقت الطلب.', 'تاريخ ووقت موافقة صاحب المتجر على الشروط.', 'بيانات تشغيل مؤقتة، مثل خطوة المحادثة الجارية في البوت.']],
      ['h2', 'الإعلانات في المتاجر المجانية'],
      ['p', 'المتجر المجاني يعرض إعلانا صغيرا في أسفل صفحته من شبكة Adsterra. شبكة الإعلان قد تضع ملفات تعريف (كوكيز) خاصة بها في متصفح الزائر، وتجمع بيانات تقنية مثل نوع المتصفح والجهاز والدولة، لعرض الإعلان وقياس مشاهداته. هذا يحدث داخل الإعلان نفسه، ولسنا نتحكم في الكوكيز التي تضعها الشبكة.'],
      ['p', 'لا نرسل إلى شبكة الإعلان أي بيانات طلب: لا اسم الزبون، ولا رقم هاتفه، ولا عنوانه، ولا ملاحظاته، ولا محتويات طلبه. صفحة إتمام الطلب، التي يكتب فيها الزبون بياناته، لا تحمل كود الإعلان ولا تسمح بتحميله.'],
      ['p', 'المتجر المشترك لا يعرض أي إعلان في أي صفحة من صفحاته.'],
      ['p', 'من لا يريد ذلك يستطيع إيقاف الكوكيز في متصفحه أو استخدام مانع إعلانات، وقد لا يظهر الإعلان حينها.'],
      ['h2', 'ما الذي لا نفعله؟'],
      ['ul', ['لا نحفظ عدد زيارات صفحات المتاجر، ولا نتعرف على الزائر ولا نتابعه بين المواقع.', 'لا نستقبل مدفوعات ولا نطلب بيانات بطاقات.', 'لا نبيع بيانات أحد.', 'لا نشارك بيانات الطلبات مع أي جهة إعلانية.', 'لا نطلب من زبون المتجر تسجيلا أو حسابا.']],
      ['h2', 'بيانات الطلبات'],
      ['p', 'بيانات الطلب ترسل إلى صاحب المتجر في تليجرام ليتمكن من التواصل مع الزبون، وتبقى محفوظة عندنا لعرض سجل الطلبات لصاحب المتجر. نحتفظ بالطلب أسبوعا واحدا فقط، حتى يمكن حسم أي خلاف بين الزبون وصاحب المتجر، ثم يحذف الطلب الأقدم من أسبوع تلقائيا. لا نستخدمها لأي غرض آخر ولا نشاركها مع أحد، ما عدا البلاغ الموضح في القسم التالي. ورقم الطلب وحالته يسجلان في متصفح الزبون نفسه على جهازه، حتى يرجع يجد طلبه في صفحة المتجر ويلغيه إن أراد؛ هذه بيانات على جهازه، ولا تصل إلينا.'],
      ['h2', 'البلاغات بين المتاجر'],
      ['p', 'لما يكون عند متجر طلب حقيقي لزبون ماردش عليه، أو مجاش يستلم، أو رقمه غلط، أو أساء للمتجر، يقدر صاحب المتجر يسجل بلاغ من زرار تحت الطلب في البوت. البلاغ يتسجل على رقم الهاتف نفسه، ومفيش فيه أي كلام حر.'],
      ['p', 'البلاغ مش بيمنع أي طلب، ومش بيوصل للزبون، ومش بيظهرله. اللي بيحصل إن صاحب متجر تاني لما يوصله طلب من نفس رقم الهاتف بيشوف علامة «عميل متبلغ عنه» مع عدد البلاغات وتاريخ آخر واحد، عشان يعرف ياخد حذره قبل ما يتعامل.'],
      ['p', 'البلاغ بيتشال أوتوماتيك في حالتين: أول ما يخلص نفس الرقم طلب عند متجر تاني غير اللي بلّغ، أو بعد ٦ شهور من تاريخ البلاغ. وصاحب الرقم يقدر يطلب حذف البلاغ في أي وقت من صفحة <a href="/contact">تواصل</a>.'],
      ['h2', 'الصور وتليجرام'],
      ['p', 'الصور تخضع لإدارة تليجرام ولسنا طرفا في تخزينها؛ دورنا يقتصر على إظهارها أو إخفائها عن صفحاتنا. وإذا حذف صاحب المتجر صورة من منتجاته فقد تبقى نسخة قديمة منها في تخزين تليجرام.'],
      ['h2', 'الاستضافة'],
      ['p', 'الخدمة تعمل على منصة Cloudflare، وقد تحتفظ المنصة بسجلات تقنية عادية لتشغيل الموقع وحمايته. نحن لا نستخدم هذه السجلات لتتبع الزوار.'],
      ['h2', 'التحقق ونموذج التواصل'],
      ['p', 'قبل إرسال الطلب، وقبل إرسال رسالة من صفحة التواصل، نستخدم خدمة Cloudflare Turnstile لتمييز الإنسان عن الروبوت وفق سياسة Cloudflare. وما تكتبه في نموذج التواصل (الاسم ووسيلة الرد والرسالة) يرسل إلى صاحب الخدمة عبر تليجرام، ولا نحفظه في قاعدة بياناتنا. لا ترسل كلمات مرور أو بيانات بطاقات.'],
      ['h2', 'الحذف والتواصل'],
      ['p', 'يمكن لصاحب المتجر طلب حذف متجره وبياناته بالكامل، ويمكن لأي زبون طلب حذف بيانات طلبه، بالتواصل معنا عبر صفحة <a href="/contact">تواصل</a>. نحذف البيانات المخزنة لدينا عند التأكد من هوية صاحب الطلب. ما بقي في تخزين تليجرام يخضع لسياسة تليجرام.']
    ]
  },
  '/terms': {
    title: 'شروط الاستخدام',
    desc: 'شروط استخدام فاست ماركت: خدمة تجريبية مجانية، ومسؤولية صاحب المتجر عن المحتوى والأسعار والطلبات.',
    body: [
      ['p', 'آخر تحديث: ' + LAST_UPDATE + '. باستخدام البوت والخدمة فإنك توافق على هذه الشروط.'],
      ['h2', 'الخدمة تجريبية'],
      ['p', 'فاست ماركت في مرحلة تجريبية، والاستخدام مجاني. المتجر المشترك يخفي الإعلانات من صفحاته. قد نغير المزايا أو الحدود أو نوقف الخدمة، ونحاول إخبار أصحاب المتاجر قبل أي تغيير كبير.'],
      ['h2', 'مسؤولية صاحب المتجر'],
      ['ul', ['صاحب المتجر مسؤول عن كل ما يكتبه ويرفعه: أسماء المنتجات، الأوصاف، الأسعار، الصور.', 'صاحب المتجر مسؤول عن صحة الأسعار وتحديثها وعن تنفيذ الطلبات التي تصله.', 'يلتزم صاحب المتجر بألا يعرض منتجات أو محتوى مخالفا للقانون أو مسيئا أو منتحلا لجهة أخرى، وألا يرفع صورا لا يملك حق استخدامها.']],
      ['h2', 'الطلبات والدفع'],
      ['p', 'الطلب المرسل عبر المتجر هو طلب وليس عملية شراء مكتملة. لا توجد مدفوعات في الخدمة، والاتفاق على السعر والتسليم والدفع يتم مباشرة بين صاحب المتجر والزبون.'],
      ['h2', 'الإيقاف'],
      ['p', 'يحق لنا إخفاء أو إيقاف أي متجر أو حساب يسيء استخدام الخدمة أو يخالف هذه الشروط، دون إشعار مسبق عند الضرورة.'],
      ['h2', 'عدم الضمان'],
      ['p', 'لا نضمن أن تعمل الخدمة دون انقطاع أو أخطاء. الخدمة تعتمد على تليجرام ومنصة الاستضافة، وقد تتأثر بهما. ننصح صاحب المتجر بالاحتفاظ بقائمة منتجاته وأسعاره.'],
      ['h2', 'الخصوصية والتواصل'],
      ['p', 'تفاصيل البيانات في <a href="/privacy">سياسة الخصوصية</a>. للاستفسار افتح صفحة <a href="/contact">تواصل</a>.']
    ]
  },
  '/contact': {
    title: 'تواصل',
    desc: 'طرق التواصل مع صاحب فاست ماركت للاستفسار أو طلب حذف البيانات.',
    body: [
      ['p', 'للاستفسار أو الإبلاغ عن مشكلة أو طلب حذف بيانات، تواصل مع صاحب الخدمة:'],
      ['links', [[OWNER_WA, 'واتساب']]],
      ['h2', 'أرسل رسالة'],
      ['form']
    ]
  }
};

const FORM_HTML = `<form id="cf" novalidate>
<label for="cf-name">الاسم</label>
<input id="cf-name" name="name" type="text" maxlength="60" autocomplete="name" required>
<label for="cf-reply">وسيلة الرد (رقم هاتف أو بريد، اختياري)</label>
<input id="cf-reply" name="reply" type="text" maxlength="80" autocomplete="off">
<label for="cf-msg">الرسالة</label>
<textarea id="cf-msg" name="message" rows="5" maxlength="1000" required></textarea>
<div id="cf-ts"></div>
<button type="submit" class="cb cbtn" id="cf-btn">إرسال</button>
<p id="cf-res" role="status" aria-live="polite"></p>
</form>
<script>
(function () {
  var KEY = '__SITEKEY__', f = document.getElementById('cf'), r = document.getElementById('cf-res'), btn = document.getElementById('cf-btn');
  var token = '', wid = null, loading = false;
  var msgs = { invalid: 'تأكد من كتابة الاسم ورسالة لا تقل عن 5 أحرف.', too_long: 'الرسالة طويلة جدا.', captcha: 'تعذر التحقق. أعد المحاولة.' };
  function draw() {
    if (wid !== null || !window.turnstile) return;
    wid = window.turnstile.render('#cf-ts', { sitekey: KEY, language: 'ar', callback: function (t) { token = t; }, 'expired-callback': function () { token = ''; }, 'error-callback': function () { token = ''; } });
  }
  function load() {
    if (loading) return; loading = true;
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true; s.onload = draw;
    document.head.appendChild(s);
  }
  f.addEventListener('focusin', load);
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    load();
    if (!token) { r.className = 'bad'; r.textContent = 'أكمل التحقق الظاهر أعلاه، ثم اضغط إرسال.'; return; }
    var d = { name: f.name.value, reply: f.reply.value, message: f.message.value, token: token };
    btn.disabled = true; r.className = ''; r.textContent = 'جار الإرسال…';
    fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (x) { return x.json(); })
      .then(function (j) {
        if (j && j.ok) { r.className = 'ok'; r.textContent = 'تم إرسال رسالتك. شكرا لك.'; f.reset(); }
        else { r.className = 'bad'; r.textContent = msgs[j && j.error] || 'تعذر إرسال الرسالة الآن. حاول لاحقا أو راسلنا على واتساب.'; }
      })
      .catch(function () { r.className = 'bad'; r.textContent = 'تعذر الاتصال. حاول لاحقا أو راسلنا على واتساب.'; })
      .then(function () { btn.disabled = false; token = ''; if (window.turnstile && wid !== null) window.turnstile.reset(wid); });
  });
})();
</script>`;

// Same content as the about page, as Telegram HTML (bot /about command).
export function aboutBotHtml(base) {
  const page = PAGES['/about'];
  const fix = s => String(s).replace(/<a href="(\/[^"]*)">([^<]*)<\/a>/g, (m, hh, t) => '\u0001' + base + hh + '\u0002' + t + '\u0003')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\u0001/g, '<a href="').replace(/\u0002/g, '">').replace(/\u0003/g, '</a>');
  const parts = ['<b>' + fix(page.title) + '</b>'];
  for (const [k, v] of page.body) {
    if (k === 'h2') parts.push('<b>' + fix(v) + '</b>');
    else if (k === 'p') parts.push(fix(v));
    else if (k === 'ul') parts.push(v.map(x => '• ' + fix(x)).join('\n'));
  }
  return parts.join('\n\n');
}

export function pageKnown(path) {
  return Object.prototype.hasOwnProperty.call(PAGES, path);
}

function renderBody(b) {
  return b.map(([k, v]) => {
    if (k === 'h2') return '<h2>' + esc(v) + '</h2>';
    if (k === 'p') return '<p>' + v + '</p>';
    if (k === 'ul') return '<ul>' + v.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    if (k === 'form') return FORM_HTML;
    if (k === 'links') return '<div class="cl">' + v.map(x => '<a class="cb" href="' + x[0] + '" target="_blank" rel="noopener">' + esc(x[1]) + '</a>').join('') + '</div>';
    return '';
  }).join('\n');
}

export function renderInfoPage(path, origin, siteKey) {
  const p = PAGES[path];
  const title = p.title + ' | فاست ماركت';
  const url = origin + path;
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="icon" type="image/png" href="/logo.png">
<meta name="theme-color" content="#f6f7f5">
<title>${esc(title)}</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${esc(url)}">
${socialMeta(origin, title, p.desc, url)}
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background: #f6f7f5; color: #14231f; min-height: 100vh; line-height: 1.9; }
a { color: #0f766e; }
main { max-width: 640px; margin: 0 auto; padding: 28px 20px 20px; }
.top { text-align: center; margin-bottom: 18px; }
.top a { display: inline-block; padding: 6px; }
.top img { width: 56px; height: 56px; display: block; border-radius: 14px; }
h1 { font-size: 26px; margin-bottom: 14px; text-align: center; }
h2 { font-size: 18px; color: #0f766e; margin: 22px 0 6px; }
p { font-size: 16px; margin-bottom: 8px; }
ul { padding-right: 22px; font-size: 16px; }
li { margin-bottom: 6px; }
.cl { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 14px; }
.cb { display: inline-block; background: #0f766e; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 999px; font-weight: 700; }
form { margin-top: 8px; }
label { display: block; font-size: 15px; font-weight: 600; margin: 12px 0 4px; }
input[type=text], textarea { width: 100%; font: inherit; font-size: 16px; padding: 10px 12px; border: 1px solid #cfd8d4; border-radius: 10px; background: #fff; color: #14231f; }
#cf-ts { margin-top: 12px; min-height: 0; }
.cbtn { border: 0; cursor: pointer; font: inherit; font-weight: 700; margin-top: 14px; }
.cbtn:disabled { opacity: .6; }
#cf-res { margin-top: 10px; min-height: 28px; font-weight: 600; }
#cf-res.ok { color: #1b6b34; }
#cf-res.bad { color: #a12a1b; }
:focus-visible { outline: 3px solid #1a73e8; outline-offset: 2px; }
.footer { text-align: center; padding: 14px; font-size: 12px; color: #6b7a75; }
</style>
</head>
<body>
<main>
<div class="top"><a href="/" aria-label="الصفحة الرئيسية"><img src="/logo.png" alt="فاست ماركت"></a></div>
<h1>${esc(p.title)}</h1>
${renderBody(p.body).replace('__SITEKEY__', esc(siteKey || ''))}
</main>
<footer class="footer"><nav aria-label="صفحات الخدمة">${footerLinks()}</nav>
<div><a href="${OWNER_SITE}" rel="noopener" style="color:inherit;text-decoration:underline;display:inline-block;padding:10px 8px">موقع رمضان إبراهيم</a></div>
<div style="margin-top:6px">${creditLine(origin)}</div></footer>
</body>
</html>`;
}
