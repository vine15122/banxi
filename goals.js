// goals.js — ເປົ້າໝາຍອອມ. meta.goals = { LAK: { m: [{ from: '2027-01', amount }], y: [{ from: '2027', amount }] }, THB: … }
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
