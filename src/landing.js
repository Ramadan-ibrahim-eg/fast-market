// The landing page: what the service does, for whom, and the public list of shops.
import { socialMeta, footerLinks, creditLine, esc } from './pages.js';

const STYLE = `
:root{--bg:#f6f7f5;--card:#fff;--ink:#14231f;--muted:#6b7a75;--line:#e6eae7;--accent:#0f766e;--soft:#e7f3f1}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:"Segoe UI",Tahoma,system-ui,-apple-system,"Noto Naskh Arabic",Arial,sans-serif;line-height:1.8}
a{color:var(--accent)}
.wrap{max-width:760px;margin:0 auto;padding:0 18px}
.top{display:flex;align-items:center;gap:10px;padding:16px 0}
.top img{width:36px;height:36px;border-radius:10px}
.top b{font-size:16px}
.hero{padding:26px 0 10px}
.hero h1{font-size:30px;line-height:1.25;margin:0 0 10px}
.hero p{color:var(--muted);font-size:16px;margin:0 0 20px;max-width:56ch}
.cta{display:flex;gap:10px;flex-wrap:wrap}
.btn{display:inline-block;padding:13px 22px;border-radius:14px;font-weight:700;text-decoration:none;font-size:16px}
.btn.primary{background:var(--accent);color:#fff}
.btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}
.sec{padding:22px 0}
.sec h2{font-size:20px;margin:0 0 12px}
.cards{display:grid;gap:12px}
@media(min-width:620px){.cards{grid-template-columns:1fr 1fr 1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
.card .ic{font-size:22px}
.card b{display:block;margin:6px 0 4px;font-size:15px}
.card span{color:var(--muted);font-size:14px}
ol.steps{padding-right:20px;margin:0}
ol.steps li{margin-bottom:8px}
.shops{display:grid;gap:10px}
@media(min-width:620px){.shops{grid-template-columns:1fr 1fr}}
.shop{display:flex;gap:12px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px;text-decoration:none;color:inherit}
.shop .av{width:44px;height:44px;border-radius:12px;background:var(--soft);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:18px;flex:0 0 auto}
.shop .n{font-weight:600;font-size:15px}
.shop .t{color:var(--muted);font-size:13px}
footer.site{text-align:center;color:var(--muted);font-size:12px;padding:26px 0 30px}
`;

export function renderLanding(origin, shops, botUsername) {
  const bot = 'https://t.me/' + botUsername;
  const title = 'فاست ماركت | متجر صغير من هاتفك';
  const desc = 'اعرض منتجاتك وأسعارها في صفحة تفتح من رابط أو رمز QR، واستقبل طلبات الزبائن في تليجرام. بدون تطبيق وبدون لوحة تحكم.';
  const shopCards = shops.length
    ? shops.map(s => '<a class="shop" href="/s/' + esc(s.slug) + '"><div class="av">' + esc([...String(s.name)][0] || 'م') + '</div><div><div class="n">' + esc(s.name) + '</div>' + (s.tagline ? '<div class="t">' + esc(s.tagline) + '</div>' : '') + '</div></a>').join('')
    : '<p style="color:var(--muted)">لا توجد متاجر منشورة بعد. كن أول واحد.</p>';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" type="image/png" href="/logo.png">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#0f766e">
<link rel="canonical" href="${esc(origin)}/">
${socialMeta(origin, title, desc, origin + '/')}
<style>${STYLE}</style>
</head>
<body>
<div class="wrap">
  <div class="top"><img src="/logo.png" alt=""><b>فاست ماركت</b></div>

  <section class="hero">
    <h1>متجر صغير من هاتفك</h1>
    <p>اعرض منتجاتك وأسعارها في صفحة تفتح من رابط أو رمز QR، ويضيف الزبون ما يريد إلى سلة، ثم يصل الطلب إليك في تليجرام باسمه ورقمه وعنوانه. بدون تطبيق، وبدون لوحة تحكم، وبدون تعقيد.</p>
    <div class="cta">
      <a class="btn primary" href="${esc(bot)}" target="_blank" rel="noopener">ابدأ من تليجرام</a>
      <a class="btn ghost" href="/demo">شاهد متجرا تجريبيا</a>
    </div>
  </section>

  <section class="sec">
    <h2>ماذا تحصل عليه؟</h2>
    <div class="cards">
      <div class="card"><div class="ic">🛍</div><b>قائمة منتجاتك</b><span>الاسم والسعر وصورة اختيارية، تعدلها من تليجرام في أي وقت.</span></div>
      <div class="card"><div class="ic">🛒</div><b>سلة وطلب في خطوة</b><span>الزبون يجمع ما يريد، ويكتب اسمه ورقمه وعنوانه، ويرسل.</span></div>
      <div class="card"><div class="ic">✈️</div><b>الطلب يصلك</b><span>يصل إلى تليجرام باسم الزبون ورقمه وعنوانه وملاحظاته، ومعه زر لتأكيد التسليم.</span></div>
      <div class="card"><div class="ic">🔢</div><b>رقم طلب واضح</b><span>ستة أرقام لكل متجر على حدة، تبدأ من 000001 وتزيد مع كل طلب.</span></div>
    </div>
  </section>

  <section class="sec">
    <h2>الطلبات والتسليم</h2>
    <div class="cards">
      <div class="card"><div class="ic">🚚</div><b>طرق تسليم بأجرة</b><span>تحددها من البوت: اسم الطريقة وأجرتها، والصفر يعني مجاني. الزبون يختار واحدة، ويشوف الأجرة والإجمالي قبل ما يبعت.</span></div>
      <div class="card"><div class="ic">📋</div><b>صفحة طلبات خاصة</b><span>رابط خاص بصاحب المتجر يفتح صفحة الطلبات في المتصفح، ومنها ينزل جدول الأسبوع شيت يفتح في إكسل.</span></div>
      <div class="card"><div class="ic">↩️</div><b>الزبون يلغي طلبه</b><span>من صفحة المتجر يلاقي طلبه ويلغيه، ويصلك الإلغاء على تليجرام، والطلب يتعلم ملغي.</span></div>
      <div class="card"><div class="ic">⚠️</div><b>بلاغ عن عميل غير موثوق</b><span>زرار تحت الطلب في تليجرام، والعلامة تظهر لأصحاب المتاجر التانية لما يوصلهم طلب من نفس الرقم، وتتشال لما الزبون يخلص طلب عند متجر تاني أو بعد ستة شهور.</span></div>
    </div>
  </section>

  <section class="sec">
    <h2>الرابط والبيانات</h2>
    <div class="cards">
      <div class="card"><div class="ic">🔗</div><b>رابط المتجر ورمز QR</b><span>رابط تفتحه من أي متصفح، ورمز QR جاهز للطباعة أو اللصق في مكان المتجر.</span></div>
      <div class="card"><div class="ic">🗓</div><b>الطلبات أسبوع واحد</b><span>الطلب يبقى محفوظا سبعة أيام ثم يحذف تلقائيا، فسجل الطلبات يبقى لآخر أسبوع فقط.</span></div>
    </div>
  </section>

  <section class="sec">
    <h2>كيف تبدأ؟</h2>
    <ol class="steps">
      <li>افتح البوت على تليجرام وأنشئ متجرك بأمر واحد.</li>
      <li>أضف منتجاتك وأسعارك، وأضف صورة لكل منتج إن أردت.</li>
      <li>خذ رابط متجرك ورمز QR، وانشرهما لزبائنك.</li>
    </ol>
  </section>

  <section class="sec">
    <h2>متاجر على فاست ماركت</h2>
    <div class="shops">${shopCards}</div>
  </section>

  <footer class="site">
    <div>${footerLinks()}</div>
    <div style="margin-top:6px">${creditLine(origin)}</div>
  </footer>
</div>
</body>
</html>`;
}

export function renderNotFound(origin) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>الصفحة غير موجودة | فاست ماركت</title>
<style>
body{margin:0;background:#f6f7f5;color:#14231f;font-family:"Segoe UI",Tahoma,Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:20px}
.box{max-width:420px}
h1{font-size:24px;margin:0 0 8px}
p{color:#6b7a75}
a{display:inline-block;margin-top:18px;background:#0f766e;color:#fff;text-decoration:none;padding:12px 22px;border-radius:14px;font-weight:700}
</style>
</head>
<body><div class="box"><h1>هذه الصفحة غير موجودة 🤔</h1><p>تأكد من الرابط، أو امسح رمز QR مرة أخرى.</p><a href="/">الصفحة الرئيسية</a></div></body>
</html>`;
}
