// goals.js — ເປົ້າໝາຍອອມ ແລະ ວົງເງິນໃຊ້ໄດ້. meta.goals = { LAK: { m: [{ from: '2027-01', amount }], y: [{ from: '2027', amount }] }, THB: … }
import { today } from './parser.js';

// ເປົ້າທີ່ໃຊ້ໃນເດືອນ/ປີ ນັ້ນ. 0 = ບໍ່ມີເປົ້າ
export const goalAt = (goals, cur, kind, key) => (goals?.[cur]?.[kind] || []).filter(g => g.from <= key).sort((a, b) => a.from.localeCompare(b.from)).pop()?.amount || 0;
// ປ່ຽນເປົ້າຕັ້ງແຕ່ from ເປັນຕົ້ນໄປ; ກ່ອນນັ້ນຄືເກົ່າ. ຄືນ object ໃໝ່
export const setGoal = (goals, cur, kind, from, amount) => ({ ...goals, [cur]: { ...goals?.[cur], [kind]: [...(goals?.[cur]?.[kind] || []).filter(g => g.from < from), { from, amount }] } });
// ງົບເກົ່າ (1.8 ລົງມາ) ມີເປົ້າອອມຕໍ່ເດືອນເປັນກີບ → ເປົ້າເດືອນ LAK ຕັ້ງແຕ່ເດືອນນີ້
export const fromBudget = (budget, day = today()) => budget?.save > 0 ? setGoal({}, 'LAK', 'm', day.slice(0, 7), budget.save) : null;

const STEP = { LAK: 1000, THB: 1, USD: 1 };
// ຄວນອອມເດືອນລະ = (ເປົ້າປີ − ອອມແລ້ວກ່ອນເດືອນນີ້) ÷ ເດືອນທີ່ເຫຼືອລວມເດືອນນີ້, ປັດຂຶ້ນ. ຄິດເປັນເຊັນ
export function needMonthly(goal, before, month, cur = 'LAK') {
  const c = Math.round((goal - before) * 100), step = STEP[cur];
  return goal > 0 && c > 0 ? Math.ceil(c / ((13 - month) * step * 100)) * step : 0;
}

/* ---------- ວົງເງິນໃຊ້ໄດ້ ---------- */
// meta.limits = { LAK: { saved: ຈຳນວນກຳນົດເອງຫຼ້າສຸດ, list: [{ from: '2027-01', mode: 'auto'|'manual', amount, only? }] } }. only = ສະເພາະເດືອນນັ້ນ
export function limitAt(limits, cur, ym) {
  const L = limits?.[cur]?.list || [];
  return L.find(x => x.only && x.from === ym) || L.filter(x => !x.only && x.from <= ym).sort((a, b) => a.from.localeCompare(b.from)).pop() || { mode: 'auto' };
}
export function setLimit(limits, cur, from, mode, amount, only) {
  const L = (limits?.[cur]?.list || []).filter(x => only ? !(x.only && x.from === from) : x.from < from);
  return { ...limits, [cur]: { saved: mode === 'manual' ? amount : limits?.[cur]?.saved || 0, list: [...L, { from, mode, ...(mode === 'manual' && { amount }), ...(only && { only: true }) }] } };
}
// ງົບເກົ່າ → ເກັບຈຳນວນໄວ້, ແຕ່ເລີ່ມດ້ວຍອັດຕະໂນມັດ
export const limitFromBudget = budget => budget?.spend > 0 ? { LAK: { saved: budget.spend, list: [] } } : null;

const DAY = { LAK: 1000, THB: 1, USD: .01 };
// ສູດເງິນໃຊ້ໄດ້ຕໍ່ມື້, ຄິດເປັນເຊັນ. before/spent = ລາຍຈ່າຍກ່ອນມື້ນີ້ / ມື້ນີ້, days = ມື້ຂອງເດືອນ, day = ວັນທີ
export function perDay({ limit, before, spent, days, day, cur }) {
  const c = v => Math.round(v * 100), st = c(DAY[cur]), fl = (v, n) => v > 0 ? Math.floor(v / (n * st)) * st / 100 : 0, L = c(limit), left = L - c(before), n = days - day + 1, rest = left - c(spent), today = fl(left, n);
  return { avg: fl(L, days), today, more: (c(today) - c(spent)) / 100, rest: rest / 100, days: n, next: n > 1 ? fl(rest, n - 1) : null };
}
