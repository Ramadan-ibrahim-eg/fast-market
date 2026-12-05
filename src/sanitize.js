// Member-entered text hygiene: strip control, invisible and bidi-override
// characters, collapse whitespace, cap length (code-point safe).
export function cleanText(s, max) {
  let t = String(s == null ? '' : s);
  t = t.replace(/[\u0000-\u001F\u007F-\u009F]/g, '');
  t = t.replace(/[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\u3164\uFEFF\uFFA0\uFFF0-\uFFF8]/g, '');
  t = t.replace(/\s+/g, ' ').trim();
  if (max) t = [...t].slice(0, max).join('');
  return t;
}