// The public store page: product list and cart. The checkout itself is a separate
// page (checkout.js) so the customer's details are never typed in a document that
// also loads the ad script.
// Everything is one HTML page with a small inline script; no framework, no build.
import { formatPrice } from './price.js';
import { socialMeta, creditLine } from './pages.js';
import { adSlot } from './ads.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Ad slot styles live here, not in STYLE: the checkout page shares STYLE and must not
// carry a single line of ad code.
const AD_CSS = `
.adbox{display:flex;justify-content:center;align-items:center;min-height:60px;margin:6px 0 10px;overflow:hidden}
.adbox iframe{max-width:100%;border:0}
@media (max-width:700px){.adbox{min-height:50px}}
`;

export const STYLE = `
:root{--bg:#f6f7f5;--card:#fff;--ink:#14231f;--muted:#6b7a75;--line:#e6eae7;--accent:#0f766e;--accent-soft:#e7f3f1;--warn:#b45309}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{background:var(--bg);color:var(--ink);font-family:"Segoe UI",Tahoma,system-ui,-apple-system,"Noto Naskh Arabic",Arial,sans-serif;line-height:1.6;padding-bottom:96px}
.wrap{max-width:720px;margin:0 auto;padding:0 14px}
header.shop{padding:18px 0 10px;display:flex;gap:12px;align-items:center}
.logo{width:56px;height:56px;border-radius:16px;object-fit:cover;background:var(--accent-soft);flex:0 0 auto}
.logo.letter{display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;color:var(--accent)}
.shop h1{margin:0;font-size:21px;line-height:1.3}
.shop .tag{margin:2px 0 0;color:var(--muted);font-size:14px}
.demo-note{background:#fff7e6;border:1px solid #f3d9a4;color:#8a5b00;border-radius:12px;padding:9px 12px;font-size:13px;margin:6px 0 12px}
.list{display:flex;flex-direction:column;gap:10px;margin:6px 0 18px}
.item{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:10px;display:flex;gap:12px;align-items:center}
.thumb{width:76px;height:76px;border-radius:12px;object-fit:cover;background:var(--accent-soft);flex:0 0 auto;display:flex;align-items:center;justify-content:center;font-size:34px}
.item .meta{flex:1 1 auto;min-width:0}
.item .name{font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis}
.item .price{color:var(--accent);font-weight:700;font-size:15px;margin-top:2px}
.add{border:0;background:var(--accent);color:#fff;width:40px;height:40px;border-radius:50%;font-size:22px;line-height:1;cursor:pointer;flex:0 0 auto}
.add:active{transform:scale(.96)}
.empty{background:var(--card);border:1px dashed var(--line);border-radius:16px;padding:26px;text-align:center;color:var(--muted)}
.bar{position:fixed;inset-inline:0;bottom:0;background:var(--accent);color:#fff;padding:12px 14px calc(12px + env(safe-area-inset-bottom));display:none;z-index:20;cursor:pointer}
.bar.on{display:block}
.bar .inner{max-width:720px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:700}
.bar .total{background:rgba(255,255,255,.18);padding:6px 12px;border-radius:999px;font-size:14px}
.sheet{position:fixed;inset:0;background:rgba(16,32,28,.45);display:none;z-index:30;align-items:flex-end;justify-content:center}
.sheet.on{display:flex}
.panel{background:var(--card);width:100%;max-width:720px;border-radius:20px 20px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));max-height:92vh;overflow:auto}
.panel h2{margin:0 0 10px;font-size:18px}
.row{display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}
.row .n{flex:1 1 auto;min-width:0}
.row .n b{display:block;font-size:14px;font-weight:600}
.row .n span{color:var(--muted);font-size:13px}
.qty{display:flex;align-items:center;gap:8px}
.qty button{width:30px;height:30px;border-radius:9px;border:1px solid var(--line);background:#fff;font-size:17px;line-height:1;cursor:pointer;color:var(--ink)}
.qty span{min-width:18px;text-align:center;font-weight:700}
.sum{display:flex;justify-content:space-between;font-weight:700;padding:14px 0 6px;font-size:16px}
.btn{display:block;width:100%;border:0;border-radius:14px;padding:14px;font-size:16px;font-weight:700;font-family:inherit;cursor:pointer}
.btn.primary{background:var(--accent);color:#fff}
.btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}
.btn:disabled{opacity:.6}
.btn+.btn{margin-top:8px}
label{display:block;font-size:13px;font-weight:600;margin:12px 0 5px}
input,textarea{width:100%;border:1px solid var(--line);border-radius:12px;padding:12px;font-size:15px;font-family:inherit;background:#fff;color:var(--ink)}
textarea{min-height:70px;resize:vertical}
.hint{color:var(--muted);font-size:12px;margin:6px 0 0}
.err{color:#b91c1c;font-size:13px;margin:10px 0 0;display:none}
.err.on{display:block}
.done{text-align:center;padding:26px 8px}
.done .tick{font-size:44px}
.done h2{margin:6px 0 4px}
.done .code{display:inline-block;background:var(--accent-soft);color:var(--accent);font-weight:700;border-radius:10px;padding:6px 14px;margin:8px 0 12px;font-size:17px}
footer.site{max-width:720px;margin:26px auto 0;padding:18px 14px 8px;text-align:center;color:var(--muted);font-size:12px}
footer.site a{color:var(--muted);text-decoration:none;margin:0 6px}
footer.site .credit{display:block;margin-top:8px}
.myorders{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:6px 0 16px}
.myorders h2{margin:0 0 4px;font-size:15px}
.myorders .notice{background:var(--accent-soft);color:var(--accent);border-radius:10px;padding:8px 10px;font-size:13px;margin:8px 0}
.mo{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line)}
.mo:last-child{border-bottom:0}
.mo .grow{flex:1 1 auto;min-width:0}
.mo .num{font-weight:700;font-size:15px;letter-spacing:1px}
.mo .st{font-size:12px;border-radius:999px;padding:2px 8px;margin-inline-start:6px;background:var(--accent-soft);color:var(--accent);font-weight:700}
.mo .st.canceled{background:#f3f4f6;color:#6b7280}
.mo .st.done{background:#ecfdf5;color:#047857}
.mo .when{color:var(--muted);font-size:12px;margin-top:2px}
.mo button{border:1px solid #fca5a5;color:#b91c1c;background:#fff;border-radius:10px;padding:7px 10px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;flex:0 0 auto}
.mo button:disabled{opacity:.6}
#adslot{max-width:720px;margin:0 auto}
@media(min-width:640px){.list{display:grid;grid-template-columns:1fr 1fr}}
`;

function productRow(p, cur, demo) {
  const thumb = p.img
    ? '<img class="thumb" src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy">'
    : '<div class="thumb" aria-hidden="true">' + esc(p.emoji || '🛍') + '</div>';
  return '<div class="item" data-id="' + p.id + '">' + thumb +
    '<div class="meta"><div class="name">' + esc(p.name) + '</div><div class="price">' + esc(formatPrice(p.price, cur)) + '</div></div>' +
    '<button class="add" type="button" aria-label="أضف ' + esc(p.name) + '" data-add="' + p.id + '">+</button></div>';
}

export function renderShop({ shop, products }, origin, opts = {}) {
  const demo = !!opts.demo;
  const paid = !!shop.paid;   // paid shops: no ad slot, no credit line. Nothing else changes.
  const cur = shop.currency || 'ج.م';
  const items = products.map(p => ({
    id: p.id,
    name: p.name,
    price: p.price,
    img: p.image_file_id ? '/img/p/' + p.id : '',
    emoji: p.emoji || ''
  }));
  const logo = !demo && shop.logo_file_id
    ? '<img class="logo" src="/img/logo/' + shop.id + '" alt="' + esc(shop.name) + '">'
    : '<div class="logo letter">' + esc([...String(shop.name || 'م')][0] || 'م') + '</div>';
  const title = shop.name + (shop.tagline ? ' | ' + shop.tagline : '') + ' - طلب أونلاين';
  const desc = shop.tagline || ('اطلب من ' + shop.name + ' أونلاين: قائمة المنتجات والأسعار، وسلة طلب ترسل مباشرة إلى المتجر.');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: shop.name,
    url: origin + '/s/' + shop.slug,
    description: desc
  };

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="${esc(shop.theme || '#0f766e')}">
${demo ? '<meta name="robots" content="noindex">' : ''}
${socialMeta(origin, shop.name, desc, origin + '/s/' + shop.slug)}
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
<style>${STYLE}${paid ? '' : AD_CSS}</style>
</head>
<body>
<div class="wrap">
  <header class="shop">${logo}<div><h1>${esc(shop.name)}</h1>${shop.tagline ? '<p class="tag">' + esc(shop.tagline) + '</p>' : ''}</div></header>
  ${demo ? '<div class="demo-note">هذا متجر تجريبي للعرض فقط. الطلبات فيه لا ترسل إلى أحد.</div>' : ''}
  <div class="list" id="list">${products.length ? products.map(p => productRow(p, cur, demo)).join('') : '<div class="empty">لا توجد منتجات معروضة بعد.</div>'}</div>
  <div class="myorders" id="myOrders" hidden>
    <h2>طلباتي في المتجر ده</h2>
    <div id="myList"></div>
  </div>
</div>

<div class="bar" id="bar"><div class="inner"><span id="barText">عرض السلة</span><span class="total" id="barTotal"></span></div></div>

<div class="sheet" id="sheet"><div class="panel" id="panel"></div></div>

${paid ? '' : adSlot(opts.adMobile, opts.adDesktop)}
<footer class="site">
  <div><a href="/">فاست ماركت</a> · <a href="/about">عن الخدمة</a> · <a href="/privacy">الخصوصية</a> · <a href="/terms">الشروط</a></div>
  ${paid ? '' : '<span class="credit">' + creditLine(origin) + '</span>'}
</footer>

<script>
(function(){
  var SHOP = ${JSON.stringify({ slug: shop.slug, currency: cur, demo: demo }).replace(/</g, '\\u003c')};
  var PRODUCTS = ${JSON.stringify(items).replace(/</g, '\\u003c')};
  var KEY = 'fm_cart_' + SHOP.slug;
  var cart = {};
  try { cart = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { cart = {}; }
  var widget = null, sending = false;

  function money(n){ var v = Math.round(n * 100) / 100; return (Number.isInteger(v) ? v : v.toFixed(2)) + ' ' + SHOP.currency; }
  function byId(id){ for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; return null; }
  function lines(){ var out = []; for (var k in cart) { var p = byId(Number(k)); if (p && cart[k] > 0) out.push({ p: p, q: cart[k] }); } return out; }
  function total(){ var t = 0; lines().forEach(function(l){ t += l.p.price * l.q; }); return t; }
  function count(){ var c = 0; lines().forEach(function(l){ c += l.q; }); return c; }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }
  function add(id){ cart[id] = Math.min(99, (cart[id] || 0) + 1); save(); drawBar(); }

  function drawBar(){
    var bar = document.getElementById('bar');
    var c = count();
    if (!c) { bar.className = 'bar'; return; }
    bar.className = 'bar on';
    document.getElementById('barText').textContent = 'عرض السلة (' + c + ')';
    document.getElementById('barTotal').textContent = money(total());
  }

  var sheet = document.getElementById('sheet');
  var panel = document.getElementById('panel');
  function close(){ sheet.className = 'sheet'; }

  function drawCart(){
    var ls = lines();
    if (!ls.length) { close(); return; }
    var html = '<h2>سلة الطلب</h2>';
    ls.forEach(function(l){
      html += '<div class="row"><div class="n"><b>' + escHtml(l.p.name) + '</b><span>' + money(l.p.price) + '</span></div>' +
        '<div class="qty"><button type="button" data-dec="' + l.p.id + '" aria-label="تقليل">−</button><span>' + l.q + '</span>' +
        '<button type="button" data-inc="' + l.p.id + '" aria-label="زيادة">+</button></div></div>';
    });
    html += '<div class="sum"><span>الإجمالي</span><span>' + money(total()) + '</span></div>';
    html += '<button class="btn primary" type="button" id="toCheckout">متابعة الطلب</button>';
    html += '<button class="btn ghost" type="button" id="toClose">أضف المزيد</button>';
    panel.innerHTML = html;
    sheet.className = 'sheet on';
  }

  function escHtml(s){ return String(s).replace(/[&<>"']/g, function(c){ return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  document.addEventListener('click', function(e){
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.getAttribute('data-add')) { add(Number(t.getAttribute('data-add'))); return; }
    if (t.getAttribute('data-inc')) { add(Number(t.getAttribute('data-inc'))); drawCart(); return; }
    if (t.getAttribute('data-dec')) {
      var id = Number(t.getAttribute('data-dec'));
      cart[id] = (cart[id] || 0) - 1;
      if (cart[id] <= 0) delete cart[id];
      save(); drawBar(); drawCart(); return;
    }
    if (t.closest && t.closest('#bar')) { drawCart(); return; }
    if (t.id === 'toCheckout') {
      if (SHOP.demo) { panel.innerHTML = '<h2>متجر تجريبي</h2><p class="hint">هذا متجر للعرض فقط، والطلبات فيه لا ترسل إلى أحد.</p><button class="btn ghost" type="button" id="toClose">رجوع</button>'; return; }
      location.href = '/s/' + encodeURIComponent(SHOP.slug) + '/checkout';
      return;
    }
    if (t.id === 'toClose') { close(); return; }
    if (t.id === 'back') { drawCart(); return; }
    if (t.id === 'send') { send(); return; }
    var ci = t.getAttribute('data-cancel');
    if (ci !== null && ci !== undefined && ci !== '') { cancelOrder(Number(ci)); return; }
    if (t.id === 'again') { close(); return; }
    if (t.id === 'sheet') { close(); return; }
  });

  // ---------- this device's orders in this shop ----------
  // Kept in the customer's own browser, under this shop's slug only: no account, no
  // login, and orders from another shop or another device never mix in.
  var OKEY = 'fm_orders_' + SHOP.slug;
  var notice = '';
  function myOrders(){
    var a = [];
    try { a = JSON.parse(localStorage.getItem(OKEY) || '[]') || []; } catch (e) { a = []; }
    if (!Array.isArray(a)) a = [];
    var cut = Date.now() - 8 * 86400000;
    return a.filter(function(o){ return o && o.code && o.token && (!o.at || new Date(o.at).getTime() > cut); });
  }
  function saveOrders(a){ try { localStorage.setItem(OKEY, JSON.stringify(a.slice(0, 20))); } catch (e) {} }
  function whenText(iso){
    var d = new Date(iso);
    if (!d || isNaN(d.getTime())) return '';
    try {
      return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) + ' · ' +
        d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
  }
  function drawOrders(){
    var box = document.getElementById('myOrders');
    var list = document.getElementById('myList');
    if (!box || !list) return;
    var a = myOrders();
    if (!a.length) { box.hidden = true; list.innerHTML = ''; return; }
    box.hidden = false;
    var html = notice ? '<div class="notice">' + escHtml(notice) + '</div>' : '';
    a.forEach(function(o, i){
      var st = o.status === 'canceled' ? 'ملغي' : (o.status === 'done' ? 'تم التسليم' : 'جديد');
      var cls = o.status === 'canceled' ? ' canceled' : (o.status === 'done' ? ' done' : '');
      html += '<div class="mo"><div class="grow"><span class="num">' + escHtml(o.code) + '</span>' +
        '<span class="st' + cls + '">' + st + '</span><div class="when">' + escHtml(whenText(o.at)) +
        (o.total ? ' · ' + escHtml(money(Number(o.total))) : '') + (o.delivery ? ' · ' + escHtml(o.delivery) : '') + '</div></div>' +
        (o.status === 'new' ? '<button type="button" data-cancel="' + i + '">إلغاء الطلب</button>' : '') + '</div>';
    });
    list.innerHTML = html;
  }
  function cancelOrder(i){
    var a = myOrders();
    var o = a[i];
    if (!o) return;
    var btn = document.querySelector('[data-cancel="' + i + '"]');
    if (btn) { btn.disabled = true; btn.textContent = 'جار الإلغاء...'; }
    fetch('/api/order/cancel', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ slug: SHOP.slug, code: o.code, token: o.token }) })
      .then(function(r){ return r.json().then(function(j){ return { ok: r.ok, j: j }; }); })
      .then(function(res){
        var j = res.j || {};
        if (res.ok && j.ok) {
          if (j.status === 'canceled') { o.status = 'canceled'; notice = 'تم إبلاغ المتجر بإلغاء الطلب'; }
        } else if (j.error === 'delivered') {
          o.status = 'done';
          notice = 'الطلب وصل للمتجر واتعامل معاه، فمينفعش يتلغي من هنا. كلم المتجر.';
        } else if (j.error === 'invalid') {
          a = a.filter(function(x){ return x.code !== o.code; });
          notice = 'الطلب مش موجود عند المتجر خلاص (الطلبات بتتشال بعد أسبوع)، فشلناه من القائمة.';
        } else {
          if (btn) { btn.disabled = false; btn.textContent = 'إلغاء الطلب'; }
          notice = 'مش عارفين نلغي دلوقتي. جرب تاني بعد شوية.';
        }
        saveOrders(a);
        drawOrders();
      })
      .catch(function(){
        if (btn) { btn.disabled = false; btn.textContent = 'إلغاء الطلب'; }
        notice = 'تعذر الاتصال. جرب تاني.';
        drawOrders();
      });
  }

  drawBar();
  drawOrders();
})();
</script>
</body>
</html>`;
}
