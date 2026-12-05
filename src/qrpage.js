// The shop's QR page: the merchant opens it from the bot to print or download the code.
import { esc } from './pages.js';

export function renderQrPage(shop, url) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>رمز QR · ${esc(shop.name)}</title>
<style>
body{margin:0;background:#f6f7f5;color:#14231f;font-family:"Segoe UI",Tahoma,Arial,sans-serif;text-align:center;padding:24px 16px}
h1{font-size:20px;margin:0 0 4px}
p{color:#6b7a75;font-size:14px;margin:0 0 18px;word-break:break-all}
img{width:220px;height:220px;background:#fff;border:1px solid #e6eae7;border-radius:16px;padding:10px}
.dl{display:flex;gap:8px;justify-content:center;margin-top:18px;flex-wrap:wrap}
button{background:#0f766e;color:#fff;border:0;border-radius:12px;padding:12px 18px;font:inherit;font-weight:700;cursor:pointer}
a{display:inline-block;margin-top:18px;color:#0f766e}
</style>
</head>
<body>
<h1>${esc(shop.name)}</h1>
<p>${esc(url)}</p>
<img id="qrimg" alt="QR" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="220" height="220">
<div class="dl">
  <button id="dlPng" type="button">تحميل PNG</button>
  <button id="dlSvg" type="button">تحميل SVG</button>
</div>
<a href="/s/${esc(shop.slug)}">فتح المتجر</a>
<script src="/qr.js"></script>
<script>
(function(){
  var url = ${JSON.stringify(url)};
  var q = qrcode(0, 'M'); q.addData(url); q.make();
  document.getElementById('qrimg').src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(q.createSvgTag({ scalable: true, margin: 2 }));
  function name(){ return '${esc(shop.slug)}-qr'; }
  document.getElementById('dlSvg').onclick = function(){
    var a = document.createElement('a');
    a.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(q.createSvgTag({ scalable: true, margin: 4 }));
    a.download = name() + '.svg'; a.click();
  };
  document.getElementById('dlPng').onclick = function(){
    var m = q.getModuleCount(), cell = 12, margin = 4, size = (m + margin * 2) * cell;
    var c = document.createElement('canvas'); c.width = c.height = size;
    var g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
    g.fillStyle = '#000';
    for (var r = 0; r < m; r++) for (var col = 0; col < m; col++) if (q.isDark(r, col)) g.fillRect((col + margin) * cell, (r + margin) * cell, cell, cell);
    var a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = name() + '.png'; a.click();
  };
})();
</script>
</body>
</html>`;
}
