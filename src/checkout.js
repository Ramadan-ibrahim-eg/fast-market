// The checkout page. It is a separate document from the shop page on purpose: the shop
// page carries the ad script, and the customer's name, phone and address must never be
// typed in a document that also runs an ad loader. This page loads no ad code at all,
// and the worker gives it a security policy that does not allow the ad host.
import { esc, STYLE } from './shop.js';
import { socialMeta, creditLine } from './pages.js';

export function renderCheckout({ shop, products, methods }, origin, opts = {}) {
  const dms = Array.isArray(methods) ? methods : [];
  const cur = shop.currency || 'ج.م';
  const paid = !!shop.paid;
  const sitekey = opts.sitekey || '';
  const items = products.map(p => ({ id: p.id, name: p.name, price: p.price }));
  const title = 'إتمام الطلب | ' + shop.name;
  const desc = 'بيانات الطلب إلى ' + shop.name + '.';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="noindex">
<meta name="theme-color" content="${esc(shop.theme || '#0f766e')}">
${socialMeta(origin, shop.name, desc, origin + '/s/' + shop.slug)}
<style>${STYLE}
.dm{display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid var(--line);font-size:15px;cursor:pointer}
.dm:last-child{border-bottom:0}
.dm input{width:auto;margin:0;accent-color:var(--accent)}
.dm .dmn{flex:1 1 auto;font-weight:600}
.dm .dmf{color:var(--accent);font-weight:700}
.co-head{display:flex;align-items:center;gap:10px;padding:14px 0 6px}
.co-head a{color:var(--accent);text-decoration:none;font-size:14px;font-weight:600}
.co-head h1{margin:0;font-size:18px;flex:1 1 auto;text-align:center;padding-inline-end:60px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;margin:10px 0 16px}
.card h2{margin:0 0 8px;font-size:16px}
.line{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--line);font-size:14px}
.line:last-of-type{border-bottom:0}
.line .q{color:var(--muted)}
</style>
</head>
<body>
<div class="wrap">
  <div class="co-head">
    <a href="/s/${esc(shop.slug)}">→ رجوع إلى المتجر</a>
    <h1>${esc(shop.name)}</h1>
  </div>

  <div class="card" id="summary"></div>
  ${dms.length ? '<div class="card" id="delivery"><h2>طريقة التسليم</h2>' + dms.map((m, i) =>
    '<label class="dm"><input type="radio" name="dm" value="' + m.id + '" data-fee="' + (Number(m.fee) || 0) + '" data-name="' + esc(m.name) + '"' + (i === 0 ? ' checked' : '') + '>' +
    '<span class="dmn">' + esc(m.name) + '</span><span class="dmf">' + (Number(m.fee) > 0 ? esc((Math.round(Number(m.fee) * 100) / 100) + ' ' + cur) : 'مجاني') + '</span></label>'
  ).join('') + '</div>' : ''}

  <div class="card">
    <h2>بيانات الطلب</h2>
    <label for="fname">الاسم</label><input id="fname" autocomplete="name" maxlength="60" placeholder="اسمك">
    <label for="fphone">رقم الهاتف</label><input id="fphone" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="01xxxxxxxxx">
    <label for="faddr">العنوان</label><textarea id="faddr" maxlength="300" placeholder="العنوان بالتفصيل، أو اكتب: استلام من المتجر"></textarea>
    <label for="fnote">ملاحظات (اختياري)</label><input id="fnote" maxlength="200" placeholder="أي تفاصيل إضافية">
    <div id="ts" style="margin-top:14px"></div>
    <p class="hint">بياناتك ترسل إلى المتجر فقط لإتمام الطلب.</p>
    <p class="err" id="err"></p>
    <button class="btn primary" type="button" id="send">إرسال الطلب</button>
    <a class="btn ghost" href="/s/${esc(shop.slug)}" style="text-align:center;text-decoration:none">رجوع إلى السلة</a>
  </div>

<footer class="site">
  <div><a href="/">فاست ماركت</a> · <a href="/about">عن الخدمة</a> · <a href="/privacy">الخصوصية</a> · <a href="/terms">الشروط</a></div>
  ${paid ? '' : '<span class="credit">' + creditLine(origin) + '</span>'}
</footer>
</div>

<script>
(function(){
  var SHOP = ${JSON.stringify({ slug: shop.slug, currency: cur, sitekey: sitekey }).replace(/</g, '\\u003c')};
  var PRODUCTS = ${JSON.stringify(items).replace(/</g, '\\u003c')};
  var KEY = 'fm_cart_' + SHOP.slug;
  var cart = {};
  try { cart = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { cart = {}; }
  var widget = null, sending = false;

  function money(n){ var v = Math.round(n * 100) / 100; return (Number.isInteger(v) ? v : v.toFixed(2)) + ' ' + SHOP.currency; }
  function byId(id){ for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; return null; }
  function lines(){ var out = []; for (var k in cart) { var p = byId(Number(k)); if (p && cart[k] > 0) out.push({ p: p, q: cart[k] }); } return out; }
  function total(){ var t = 0; lines().forEach(function(l){ t += l.p.price * l.q; }); return t; }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }
  function escHtml(s){ return String(s).replace(/[&<>"']/g, function(c){ return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  var summary = document.getElementById('summary');
  var HAS_DM = ${dms.length ? 'true' : 'false'};
  function dmSel(){ return document.querySelector('input[name="dm"]:checked'); }
  function feeNow(){ var el = dmSel(); return el ? (Number(el.getAttribute('data-fee')) || 0) : 0; }
  function drawSummary(){
    var ls = lines();
    if (!ls.length) {
      summary.innerHTML = '<h2>السلة فارغة</h2><p class="hint">ارجع إلى المتجر وأضف ما تريد أولا.</p>';
      var b = document.getElementById('send');
      if (b) b.disabled = true;
      return false;
    }
    var html = '<h2>ملخص الطلب</h2>';
    ls.forEach(function(l){
      html += '<div class="line"><span>' + escHtml(l.p.name) + ' <span class="q">× ' + l.q + '</span></span><span>' + money(l.p.price * l.q) + '</span></div>';
    });
    if (HAS_DM) {
      var sel = dmSel();
      var nm = sel ? sel.getAttribute('data-name') : '';
      var f = feeNow();
      html += '<div class="line"><span>التوصيل' + (nm ? ' · ' + escHtml(nm) : '') + '</span><span>' + (f > 0 ? money(f) : 'مجاني') + '</span></div>';
      html += '<div class="sum"><span>الإجمالي شامل التوصيل</span><span>' + money(total() + f) + '</span></div>';
    } else {
      html += '<div class="sum"><span>الإجمالي</span><span>' + money(total()) + '</span></div>';
    }
    summary.innerHTML = html;
    return true;
  }

  function renderTurnstile(){
    var el = document.getElementById('ts');
    if (!el || !SHOP.sitekey) return;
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
    if (SHOP.sitekey) {
      token = (widget != null && window.turnstile) ? (window.turnstile.getResponse(widget) || '') : '';
      if (!token) return fail('أكمل التحقق (أنا لست روبوتا) ثم أرسل.');
    }
    sending = true;
    var b = document.getElementById('send');
    b.disabled = true; b.textContent = 'جار الإرسال...';
    var payload = {
      slug: SHOP.slug, name: name, phone: phone, address: addr, note: note, token: token,
      method: (function(){ var el = dmSel(); return el ? Number(el.value) : 0; })(),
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
        cart = {}; save();
        var code = res.j.code;
        // Keep the number and its secret in this browser, so the customer can find the
        // order on the shop page later and cancel it.
        try {
          if (res.j.token) {
            var okey = 'fm_orders_' + SHOP.slug;
            var mine = JSON.parse(localStorage.getItem(okey) || '[]');
            if (!Array.isArray(mine)) mine = [];
            mine.unshift({ code: code, token: res.j.token, at: new Date().toISOString(), status: 'new', total: res.j.total || 0, delivery: res.j.delivery || '' });
            localStorage.setItem(okey, JSON.stringify(mine.slice(0, 20)));
          }
        } catch (e) {}
        summary.innerHTML = '';
        document.body.querySelector('.card:last-of-type').innerHTML = '<div class="done"><div class="tick">✅</div>' +
          '<h2>تم إرسال طلبك</h2><div class="code">رقم الطلب: ' + escHtml(code) + '</div>' +
          '<p class="hint">وصل الطلب إلى المتجر، وسيتواصل معك لتأكيد التفاصيل.</p>' +
          '<a class="btn primary" href="/s/' + encodeURIComponent(SHOP.slug) + '" style="text-align:center;text-decoration:none">طلب جديد</a></div>';
        sending = false;
      })
      .catch(function(){
        if (widget != null && window.turnstile) window.turnstile.reset(widget);
        fail('تعذر الاتصال. تحقق من الشبكة وحاول مرة أخرى.');
      });
  }

  document.addEventListener('click', function(e){
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.id === 'send') { send(); return; }
  });

  document.addEventListener('change', function(e){
    if (e && e.target && e.target.name === 'dm') drawSummary();
  });

  if (drawSummary()) renderTurnstile();
})();
</script>
${sitekey ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>' : ''}
</body>
</html>`;
}
