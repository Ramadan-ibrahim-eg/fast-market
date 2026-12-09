// One phone number, one shape.
// The same person types his number in many ways: "0100 123 4567", "+20 100 123 4567",
// "00201001234567", or with Arabic-Indic digits. Before a number is stored or compared it
// is reduced to plain digits with the local leading zero, so two orders from the same
// person always match even when they were typed differently.
export function normPhone(raw) {
  let s = String(raw == null ? '' : raw);
  // Arabic-Indic (٠-٩) and Persian (۰-۹) digits are digits too.
  s = s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, c => String(c.charCodeAt(0) & 15));
  // Digits only: spaces, dashes, brackets and the plus sign carry no meaning here.
  s = s.replace(/[^0-9]/g, '');
  if (!s) return '';
  // International forms of the same local number: 0020..., 20... and +20... all become 0...
  if (s.startsWith('0020')) s = s.slice(4);
  else if (s.startsWith('20') && s.length >= 12) s = s.slice(2);
  // A mobile number typed without the local zero is still the same number.
  if (s.length === 10 && s.startsWith('1')) s = '0' + s;
  return s;
}
