// The merchant's orders page: the shop owner reads the orders that reached his shop
// without opening Telegram. It shows the customer's name, phone and address, so it is
// opened with a private link only (see ordersToken in db.js), it is never cached, never
// indexed, and it loads no script and no ad of any kind.
import { esc, STYLE } from './shop.js';
import { formatPrice } from './price.js';
import { flagLine } from './flags.js';

const STATUS = { new: 'جديد', done: 'تم التسليم', canceled: 'ملغي' };

// Arabic month names, so the date reads naturally without relying on the runtime's
// locale data.
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function when(iso) {
  const d = new Date(iso);
  if (!d || isNaN(d.getTime())) return '';
  // Cairo is the shop's audience; show the date in that clock.
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  }).formatToParts(d).reduce((a, x) => (a[x.type] = x.value, a), {});
  const hh = String(p.hour).replace(/^0/, '');
  return p.day + ' ' + MONTHS[Number(p.month) - 1] + ' ' + p.year + ' · ' + hh + ':' + p.minute + ' ' + (String(p.dayPeriod || '').toLowerCase() === 'pm' ? 'م' : 'ص');
}

function items(order, cur) {
  let list = [];
  try { list = JSON.parse(order.items_json || '[]'); } catch (e) { list = []; }
  if (!Array.isArray(list)) return '';
  return list.map(l => '<div class="oi"><span>' + esc(l.qty) + ' × ' + esc(l.name) + '</span><span>' + esc(formatPrice((l.price || 0) * (l.qty || 0), cur)) + '</span></div>').join('');
}

function card(order, cur, flag) {
  const st = STATUS[order.status] || order.status || '';
  const cls = order.status === 'done' ? 'done' : (order.status === 'canceled' ? 'canceled' : 'new');
  const mark = flagLine(flag);
  return `<div class="ord">
  <div class="ord-h">
    <span class="code">${esc(order.code)}</span>
    <span class="chip ${cls}">${esc(st)}</span>
    <span class="when">${esc(when(order.created_at))}</span>
  </div>
  <div class="row"><span class="k">الاسم</span><span class="v">${esc(order.customer_name)}</span></div>
  <div class="row"><span class="k">الهاتف</span><span class="v"><a href="tel:${esc(order.phone)}">${esc(order.phone)}</a></span></div>
  ${mark ? '<div class="row"><span class="k">تنبيه</span><span class="v warn">' + esc(mark) + '</span></div>' : ''}
  <div class="row"><span class="k">العنوان</span><span class="v">${esc(order.address)}</span></div>
  ${order.note ? '<div class="row"><span class="k">ملاحظات</span><span class="v">' + esc(order.note) + '</span></div>' : ''}
  <div class="items">${items(order, cur)}</div>
  <div class="total"><span>الإجمالي</span><span>${esc(formatPrice(order.total, cur))}</span></div>
</div>`;
}

export function renderOrdersPage(shop, orders, opts = {}) {
  const cur = shop.currency || 'ج.م';
  const download = opts.downloadHref || '';
  const title = 'طلبات ' + shop.name;
  const flags = opts.flags || new Map();
  const body = orders.length
    ? orders.map(o => card(o, cur, flags.get(o.phone))).join('')
    : '<div class="empty">لا توجد طلبات بعد.</div>';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="${esc(shop.theme || '#0f766e')}">
<style>${STYLE}
.ord-head{display:flex;align-items:center;gap:10px;padding:14px 0 6px}
.ord-head a{color:var(--accent);text-decoration:none;font-size:14px;font-weight:600}
.ord-head h1{margin:0;font-size:18px;flex:1 1 auto;text-align:center;padding-inline-end:60px}
.sub{color:var(--muted);font-size:13px;margin:0 0 10px;text-align:center}
.sub a{color:var(--accent);text-decoration:none;font-weight:600}
.ord{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:0 0 12px}
.ord-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid var(--line);margin-bottom:6px}
.code{font-weight:700;font-size:15px}
.chip{font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px}
.chip.new{background:#fef3c7;color:#92400e}
.chip.done{background:#dcfce7;color:#166534}
.chip.canceled{background:#e5e7eb;color:#374151}
.when{margin-inline-start:auto;color:var(--muted);font-size:12px}
.row{display:flex;gap:10px;padding:5px 0;font-size:14px;border-bottom:1px dashed var(--line)}
.row:last-of-type{border-bottom:0}
.row .k{color:var(--muted);min-width:64px}
.row .v{flex:1 1 auto;word-break:break-word}
.row .v a{color:var(--accent);text-decoration:none}
.row .v.warn{color:#b45309;font-weight:600}
.items{margin-top:8px;padding-top:8px;border-top:1px solid var(--line);font-size:14px}
.oi{display:flex;justify-content:space-between;gap:10px;padding:3px 0}
.total{display:flex;justify-content:space-between;gap:10px;margin-top:8px;padding-top:8px;border-top:1px solid var(--line);font-weight:700}
.empty{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:26px 14px;text-align:center;color:var(--muted)}
</style>
</head>
<body>
<div class="wrap">
  <div class="ord-head">
    <a href="/s/${esc(shop.slug)}">→ المتجر</a>
    <h1>الطلبات</h1>
  </div>
  <p class="sub">${esc(shop.name)} · ${orders.length} طلب · <a href="">تحديث</a>${download ? ' · <a href="' + esc(download) + '">⬇️ تنزيل جدول</a>' : ''} · آخر 7 أيام</p>
  ${body}
</div>
</body>
</html>`;
}

// The same orders as a sheet for Excel. Only this shop's retained rows; built on the
// server so the page itself stays free of script.
function csvCell(v) {
  let t = String(v == null ? '' : v);
  // A cell starting with = + - @ (or tab/CR) would be read as a formula: keep it text.
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
  if (/[",\n\r]/.test(t)) t = '"' + t.replace(/"/g, '""') + '"';
  return t;
}
// Phone as a text value so the leading zero survives. Digits, +, space and - only.
// Order number as text, so the leading zeros are still there in Excel.
function csvCode(v) {
  return '="' + String(v == null ? '' : v).replace(/[^0-9]/g, '') + '"';
}
function csvPhone(v) {
  return '="' + String(v == null ? '' : v).replace(/[^0-9+\- ]/g, '') + '"';
}
function itemsText(order) {
  let list = [];
  try { list = JSON.parse(order.items_json || '[]'); } catch (e) { list = []; }
  if (!Array.isArray(list)) return '';
  return list.map(l => (l.qty || 0) + ' × ' + (l.name || '')).join(' | ');
}
export function renderOrdersCsv(shop, orders) {
  const cur = shop.currency || 'ج.م';
  const head = ['رقم الطلب', 'التاريخ', 'الحالة', 'الاسم', 'الهاتف', 'العنوان', 'ملاحظات', 'المنتجات', 'الإجمالي (' + cur + ')'];
  const rows = [head.map(csvCell).join(',')];
  for (const o of orders) {
    rows.push([csvCode(o.code), csvCell(when(o.created_at)), csvCell(STATUS[o.status] || o.status || ''), csvCell(o.customer_name),
      csvPhone(o.phone), csvCell(o.address || ''), csvCell(o.note || ''), csvCell(itemsText(o)), csvCell(formatPrice(o.total, cur))].join(','));
  }
  return '\ufeff' + rows.join('\r\n') + '\r\n';
}
