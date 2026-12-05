// Product price: required for a store, positive, capped. Arabic-Indic digits and
// a comma decimal separator are accepted because that is what phones type.
export function parsePrice(raw) {
  if (raw === null || raw === undefined) return { ok: false, value: null };
  const s = String(raw)
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(',', '.')
    .replace(/[^\d.]/g, '')
    .trim();
  if (s === '' || !/^\d+(\.\d{1,2})?$/.test(s)) return { ok: false, value: null };
  const n = Number(s);
  if (!(n > 0 && n < 1000000)) return { ok: false, value: null };
  return { ok: true, value: Math.round(n * 100) / 100 };
}

export function formatPrice(n, currency) {
  const v = Math.round(Number(n) * 100) / 100;
  const s = Number.isInteger(v) ? String(v) : v.toFixed(2);
  return s + ' ' + (currency || 'ج.م');
}
