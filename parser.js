// parser.js — ອ່ານຈຳນວນເງິນທີ່ພິມ ແລະ ຈັດຮູບແບບຕົວເລກ/ວັນທີ
export const CUR = { LAK: 'ກີບ', THB: 'ບາດ', USD: 'ໂດລາ' };
const r2 = n => Math.round(n * 100) / 100;

// "30" = 30.000 ກີບ · "1.250.000" = 1.250.000 · "37.5" = 37.500 ກີບ · ບາດ/ໂດລາ ບໍ່ຄູນພັນ
export function parseNum(s, cur = 'LAK') {
  s = String(s).trim();
  if (!s) return NaN;
  let n;
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return +s.replace(/[.,]/g, '');
  const m = s.match(/^(\d{1,3}(?:\.\d{3})+),(\d{1,2})$|^(\d{1,3}(?:,\d{3})+)\.(\d{1,2})$/);          // 1.499,99
  if (m) return r2(+((m[1] || m[3]).replace(/[.,]/g, '') + '.' + (m[2] || m[4])));
  if (/^\d+([.,]\d{1,2})?$/.test(s)) n = +s.replace(',', '.'); else return NaN;
  return r2(cur === 'LAK' && n < 1000 ? n * 1000 : n);
}
export function evalExpr(str, cur = 'LAK') {
  const s = String(str).replace(/\s/g, '').replace(/[−–]/g, '-').replace(/[+-]+$/, '');
  if (!s) return { parts: [], total: 0, ok: false };
  const toks = s.match(/[+-]?[^+-]+/g) || [];
  const parts = toks.map(t => (t[0] === '-' ? -1 : 1) * parseNum(t.replace(/^[+-]/, ''), cur));
  const total = r2(parts.reduce((a, b) => a + b, 0));
  return { parts, total, ok: parts.every(p => !isNaN(p)) && total > 0 };
}
export function fmt(n, cur = 'LAK') {
  const neg = n < 0; n = Math.abs(r2(n));
  const [i, d] = (cur === 'LAK' ? String(Math.round(n)) : n.toFixed(2)).split('.');
  return (neg ? '−' : '') + i.replace(/\B(?=(\d{3})+$)/g, '.') + (d && +d ? ',' + d : '');
}
export const money = (n, cur = 'LAK') => cur === 'LAK' ? fmt(n) : fmt(n, cur) + (cur === 'THB' ? ' ฿' : ' $');
// ເລດແລກເງິນ: ກີບທຽບ 1 ໜ່ວຍ (1 ฿ = 666,67 ₭), ບາດ-ໂດລາ ທຽບ 1 ໂດລາ
const SY = { LAK: '₭', THB: '฿', USD: '$' };
export const fxPair = (a, b) => [a, b].includes('USD') ? ['USD', [a, b].includes('LAK') ? 'LAK' : 'THB'] : ['THB', 'LAK'];   // [1 ໜ່ວຍຂອງ, ເປັນ]
export const rateOf = (cur, amount, toCur, toAmount) => cur === toCur || !(amount > 0) || !(toAmount > 0) ? 0 : cur === fxPair(cur, toCur)[0] ? toAmount / amount : amount / toAmount;
export const applyRate = (cur, amount, toCur, rate) => { if (cur === toCur || !(amount > 0) || !(rate > 0)) return 0; const v = cur === fxPair(cur, toCur)[0] ? amount * rate : amount / rate; return toCur === 'LAK' ? Math.round(v) : r2(v); };
// ເລດບໍ່ຄູນພັນ. "21.500" ₭ = 21500, ແຕ່ "32.505" ฿ = 32,505
export const parseRate = (s, quote) => quote === 'THB' ? (/^\d+([.,]\d+)?$/.test(String(s).trim()) ? +String(s).trim().replace(',', '.') : NaN) : parseNum(s, 'USD');
export function rateText(cur, amount, toCur, toAmount, rate) {
  const v = rate || rateOf(cur, amount, toCur, toAmount), [b, q] = fxPair(cur, toCur);
  return v ? `1 ${SY[b]} = ${fmt(v, 'USD')} ${SY[q]}` : '';
}
// ຄ່າສຳລັບເອົາກັບໄປແກ້ໃນຊ່ອງພິມ
export const editable = (n, cur) => !n ? '' : cur === 'LAK' && n < 1000 ? String(n / 1000).replace('.', ',') : fmt(n, cur);

const p2 = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const today = () => iso(new Date());
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const dmy = s => s ? s.split('-').reverse().join('/') : '';
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return iso(d).slice(0, 7); };
export const monthEnd = ym => addDays(addMonths(ym, 1) + '-01', -1);
// ວັນຄົບກຳນົດໃນເດືອນນັ້ນ: ເດືອນສັ້ນໃຊ້ມື້ສຸດທ້າຍ (31 → 28/02)
export const dueDay = (day, ym) => Math.min(day, +monthEnd(ym).slice(8));
export const monthName = ym => { const [y, m] = ym.split('-'); return `ເດືອນ ${+m}/${y}`; };
const DAY = ['ວັນອາທິດ', 'ວັນຈັນ', 'ວັນອັງຄານ', 'ວັນພຸດ', 'ວັນພະຫັດ', 'ວັນສຸກ', 'ວັນເສົາ'];
export const dayName = s => s === today() ? 'ມື້ນີ້' : s === addDays(today(), -1) ? 'ມື້ວານ' : `${DAY[toDate(s).getDay()]} ${dmy(s)}`;
