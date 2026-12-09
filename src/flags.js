// Reports merchants send from the bot about a customer who wasted their time.
// A report is tied to one real order, is never shown to the customer, and never blocks
// an order: it only warns other merchants who receive an order from the same phone
// number. A report is cleared when the same number completes an order at a different
// shop, and it expires by itself after six months.
export const FLAG_REASONS = {
  noanswer: 'ماردش',
  nostop: 'مجاش يستلم',
  wrongnum: 'رقم غلط',
  abuse: 'إساءة'
};

export const FLAG_MONTHS = 6;

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

// "5 ديسمبر" — short and readable in a message line.
export function shortDate(iso) {
  const d = new Date(iso);
  if (!d || isNaN(d.getTime())) return '';
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'numeric', year: 'numeric' })
    .formatToParts(d).reduce((a, x) => (a[x.type] = x.value, a), {});
  return String(p.day).replace(/^0/, '') + ' ' + MONTHS[Number(p.month) - 1];
}

// Only live reports count: an expired one is gone even if its row is still there.
const LIVE = "datetime(expires_at) > datetime('now')";

export async function flagsForPhone(db, phone) {
  if (!phone) return { count: 0, last: '' };
  const r = await db.prepare(
    'SELECT COUNT(*) AS n, MAX(created_at) AS last FROM customer_flags WHERE phone = ? AND ' + LIVE
  ).bind(phone).first();
  return { count: (r && r.n) || 0, last: (r && r.last) || '' };
}

// The same read for a page full of orders: one query, then a phone -> report map.
export async function flagsForPhones(db, phones) {
  const map = new Map();
  const list = Array.from(new Set((phones || []).filter(Boolean)));
  if (!list.length) return map;
  const marks = list.map(() => '?').join(',');
  const { results } = await db.prepare(
    'SELECT phone, COUNT(*) AS n, MAX(created_at) AS last FROM customer_flags WHERE phone IN (' + marks + ') AND ' + LIVE + ' GROUP BY phone'
  ).bind(...list).all();
  for (const r of results || []) map.set(r.phone, { count: r.n || 0, last: r.last || '' });
  return map;
}

// One report per shop per number: a merchant cannot pile reports on the same person.
export async function addFlag(db, { shopId, orderId, phone, reason }) {
  if (!FLAG_REASONS[reason] || !phone) return { ok: false, why: 'bad' };
  const seen = await db.prepare('SELECT id FROM customer_flags WHERE reported_by_shop_id = ? AND phone = ?').bind(shopId, phone).first();
  if (seen) return { ok: false, why: 'exists' };
  await db.prepare(
    "INSERT INTO customer_flags (phone, reported_by_shop_id, order_id, reason, created_at, expires_at) VALUES (?, ?, ?, ?, datetime('now'), datetime('now', '+" + FLAG_MONTHS + " months'))"
  ).bind(phone, shopId, orderId, reason).run();
  return { ok: true };
}

// The customer finished an order at this shop, so the reports other shops made about him
// are answered: they go away. This shop's own report stays.
export async function clearFlagsElsewhere(db, phone, shopId) {
  if (!phone) return;
  await db.prepare('DELETE FROM customer_flags WHERE phone = ? AND reported_by_shop_id <> ?').bind(phone, shopId).run();
}

export async function dropExpiredFlags(db) {
  try { await db.prepare("DELETE FROM customer_flags WHERE datetime(expires_at) <= datetime('now')").run(); } catch (e) { /* never fail a cron run */ }
}

// One line for the merchant, next to the order. Empty when there is nothing to say.
export function flagLine(flag) {
  if (!flag || !flag.count) return '';
  const n = flag.count === 1 ? 'بلاغ واحد' : flag.count === 2 ? 'بلاغين' : flag.count + ' بلاغات';
  const last = shortDate(flag.last);
  return '⚠️ عميل متبلغ عنه (' + n + (last ? ' · آخر بلاغ: ' + last : '') + ')';
}
