// The public store page: product list, cart, checkout form and order confirmation.
// Everything is one HTML page with a small inline script; no framework, no build.
import { formatPrice } from './price.js';
import { socialMeta, creditLine } from './pages.js';
import { adSlot } from './ads.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const STYLE = `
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
.adbox{display:flex;justify-content:center;align-items:center;min-height:60px;margin:6px 0 10px;overflow:hidden}
.adbox iframe{max-width:100%;border:0}
@media (max-width:700px){.adbox{min-height:50px}}
.done .code{display:inline-block;background:var(--accent-soft);color:var(--accent);font-weight:700;border-radius:10px;padding:6px 14px;margin:8px 0 12px;font-size:17px}
footer.site{max-width:720px;margin:26px auto 0;padding:18px 14px 8px;text-align:center;color:var(--muted);font-size:12px}
footer.site a{color:var(--muted);text-decoration:none;margin:0 6px}
footer.site .credit{display:block;margin-top:8px}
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
  const sitekey = opts.sitekey || '';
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
<style>${STYLE}</style>
</head>
<body>
<div class="wrap">
  <header class="shop">${logo}<div><h1>${esc(shop.name)}</h1>${shop.tagline ? '<p class="tag">' + esc(shop.tagline) + '</p>' : ''}</div></header>
  ${demo ? '<div class="demo-note">هذا متجر تجريبي للعرض فقط. الطلبات فيه لا ترسل إلى أحد.</div>' : ''}
  <div class="list" id="list">${products.length ? products.map(p => productRow(p, cur, demo)).join('') : '<div class="empty">لا توجد منتجات معروضة بعد.</div>'}</div>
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
  var SHOP = ${JSON.stringify({ slug: shop.slug, currency: cur, demo: demo, sitekey: sitekey }).replace(/</g, '\\u003c')};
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

  function drawCheckout(){
    var ls = lines();
    var html = '<h2>بيانات الطلب</h2>';
    html += '<div class="sum"><span>' + ls.length + ' صنف</span><span>' + money(total()) + '</span></div>';
    html += '<label for="fname">الاسم</label><input id="fname" autocomplete="name" maxlength="60" placeholder="اسمك">';
    html += '<label for="fphone">رقم الهاتف</label><input id="fphone" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="01xxxxxxxxx">';
    html += '<label for="faddr">العنوان</label><textarea id="faddr" maxlength="300" placeholder="العنوان بالتفصيل، أو اكتب: استلام من المتجر"></textarea>';
    html += '<label for="fnote">ملاحظات (اختياري)</label><input id="fnote" maxlength="200" placeholder="أي تفاصيل إضافية">';
    if (!SHOP.demo && SHOP.sitekey) html += '<div id="ts" style="margin-top:14px"></div>';
    html += '<p class="hint">بياناتك ترسل إلى المتجر فقط لإتمام الطلب.</p>';
    html += '<p class="err" id="err"></p>';
    html += '<button class="btn primary" type="button" id="send">إرسال الطلب</button>';
    html += '<button class="btn ghost" type="button" id="back">رجوع إلى السلة</button>';
    panel.innerHTML = html;
    sheet.className = 'sheet on';
    if (!SHOP.demo && SHOP.sitekey) renderTurnstile();
  }

  // The Turnstile script loads in the background; render as soon as it is ready.
  function renderTurnstile(){
    var el = document.getElementById('ts');
    if (!el) return;
    if (!window.turnstile) { setTimeout(renderTurnstile, 300); return; }
    widget = window.turnstile.render(el, { sitekey: SHOP.sitekey, language: 'ar', theme: 'light' });
  }

  function fail(msg){
    var e = document.getElementById('err');
    if (e) { e.textContent = msg; e.className = 'err on'; }
    sending = false;
    var b = document.getElementById('send');
    if (b) { b.disabled = false; b.textContent = 'إرسال الطلب'; }
  }

  function send(){
    if (sending) return;
    var name = (document.getElementById('fname').value || '').trim();
    var phone = (document.getElementById('fphone').value || '').trim();
    var addr = (document.getElementById('faddr').value || '').trim();
    var note = (document.getElementById('fnote').value || '').trim();
    if (name.length < 2) return fail('اكتب اسمك أولا.');
    var digits = phone.replace(/[^0-9]/g, '');
    if (digits.length < 7) return fail('رقم الهاتف غير صحيح.');
    if (addr.length < 5) return fail('اكتب العنوان أو طريقة الاستلام.');
    var token = '';
    if (!SHOP.demo && SHOP.sitekey) {
      token = (widget != null && window.turnstile) ? (window.turnstile.getResponse(widget) || '') : '';
      if (!token) return fail('أكمل التحقق (أنا لست روبوتا) ثم أرسل.');
    }
    sending = true;
    var b = document.getElementById('send');
    b.disabled = true; b.textContent = 'جار الإرسال...';
    var payload = {
      slug: SHOP.slug, name: name, phone: phone, address: addr, note: note, token: token,
      items: lines().map(function(l){ return { id: l.p.id, qty: l.q }; })
    };
    fetch('/api/order', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function(r){ return r.json().then(function(j){ return { ok: r.ok, j: j }; }); })
      .then(function(res){
        if (!res.ok || !res.j.ok) {
          if (widget != null && window.turnstile) window.turnstile.reset(widget);
          var m = res.j && res.j.error;
          if (m === 'captcha') return fail('التحقق لم ينجح. أعد المحاولة.');
          if (m === 'busy') return fail('المتجر يستقبل طلبات كثيرة الآن. حاول بعد قليل.');
          if (m === 'closed') return fail('المتجر لا يستقبل طلبات الآن.');
          return fail('لم يتم إرسال الطلب. حاول مرة أخرى.');
        }
        cart = {}; save(); drawBar();
        var code = res.j.code;
        panel.innerHTML = '<div class="done"><div class="tick">✅</div><h2>تم إرسال طلبك</h2>' +
          '<div class="code">' + escHtml(code) + '</div>' +
          '<p class="hint">وصل الطلب إلى المتجر، وسيتواصل معك لتأكيد التفاصيل.</p>' +
          '<button class="btn primary" type="button" id="again">طلب جديد</button></div>';
        sending = false;
      })
      .catch(function(){
        if (widget != null && window.turnstile) window.turnstile.reset(widget);
        fail('تعذر الاتصال. تحقق من الشبكة وحاول مرة أخرى.');
      });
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
    if (t.id === 'toCheckout') { drawCheckout(); return; }
    if (t.id === 'toClose') { close(); return; }
    if (t.id === 'back') { drawCart(); return; }
    if (t.id === 'send') { send(); return; }
    if (t.id === 'again') { close(); return; }
    if (t.id === 'sheet') { close(); return; }
  });

  drawBar();
})();
</script>
${demo ? '' : '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>'}
</body>
</html>`;
}
