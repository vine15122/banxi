// carry.js — ຍອດຍົກ: minus = ຍົກຫັກຕໍ່, plus = ຍົກຕໍ່ເປັນລາຍຮັບ, cust = ລູກຄ້າຄ້າງຄ່າຫວຍ
import { S, get, uid, writeAll } from './db.js';
export const KIND = { minus: 'ຍົກຫັກຕໍ່', plus: 'ຍົກຕໍ່', cust: 'ລູກຄ້າຄ້າງ' };
// ວິທີຕັດ: expense/spend ກະທົບຍອດເຫຼືອ, clear/save ບໍ່ກະທົບ
export const MODE = { expense: 'ຍົກເປັນລາຍຈ່າຍ', clear: 'ຫັກສະສາງ', save: 'ເອົາເຂົ້າເງິນເກັບ', spend: 'ເອົາເຂົ້າເງິນໃຊ້ໄດ້' };
export const WAYS = { minus: ['expense', 'clear'], plus: ['save', 'spend'], cust: [] };
const DEF = { minus: 'expense', plus: 'spend' };
export const modeOf = (c, s) => s.mode || DEF[c.kind];       // ການຕັດເກົ່າບໍ່ມີ mode
const r2 = n => Math.round(n * 100) / 100;
export const settled = c => r2((c.settles || []).reduce((a, s) => a + s.amount, 0));
export const rest = c => r2(c.amount - settled(c));
export const status = c => rest(c) <= 0 ? 'ຕັດໝົດແລ້ວ' : settled(c) ? 'ຕັດບາງສ່ວນ' : 'ຍັງບໍ່ຕັດ';
export const openList = kinds => S.carry.filter(c => kinds.includes(c.kind) && rest(c) > 0).sort((a, b) => b.date.localeCompare(a.date));
// ຄິດວ່າຕ້ອງຂຽນຫຍັງ (ບໍ່ແຕະ DB). s.acc = ບ່ອນອອມ: ສ້າງ tx ອອມ/ຖອນ ທີ່ຜູກກັບການຕັດ
export function settlePlan(c, { acc, ...s }) {
  if (!(s.amount > 0) || s.amount > rest(c)) throw Error('ຈຳນວນຕ້ອງບໍ່ເກີນຍອດທີ່ຍັງຄ້າງ');
  const mode = modeOf(c, s), st = { id: uid(), ...s, ...(mode && { mode }) }, tx = [];
  if (mode && !WAYS[c.kind].includes(mode)) throw Error('ວິທີຕັດບໍ່ກົງກັບປະເພດຍອດຍົກ');
  if (mode === 'save' && !acc) throw Error('ເລືອກບ່ອນອອມກ່ອນ');
  if (acc && (mode === 'save' || mode === 'clear')) {
    st.tx = uid();
    tx.push({ id: st.tx, type: 'save', to: acc, back: mode === 'clear', amount: s.amount, cur: c.cur, date: s.date, time: '', note: c.name, at: Date.now(), carry: c.id });
  }
  return { puts: { carry: [{ ...c, settles: [...(c.settles || []), st] }], tx }, dels: {} };
}
// tx ທີ່ຜູກ (ອອມ) ລຶບເລີຍ; tx ລູກຄ້າ ໄປຖັງຂີ້ເຫຍື້ອຄືເກົ່າ
export function undoPlan(c, sid) {
  const t = get('tx', c.settles.find(s => s.id === sid)?.tx);
  return { puts: { carry: [{ ...c, settles: c.settles.filter(s => s.id !== sid) }], tx: t && !t.carry ? [{ ...t, del: Date.now() }] : [] }, dels: { tx: t?.carry ? [t.id] : [] } };
}
export async function settle(c, s) { const p = settlePlan(c, s); await writeAll(p.puts, p.dels); return p.puts.carry[0]; }
export async function unsettle(c, sid) { const p = undoPlan(c, sid); await writeAll(p.puts, p.dels); }
// ລຶບຍອດຍົກ ພ້ອມ tx ອອມທີ່ຜູກ
export const dropCarry = c => writeAll({}, { carry: [c.id], tx: (c.settles || []).map(s => s.tx).filter(id => get('tx', id)?.carry) });
// ຍອດຍົກທີ່ເປັນເຈົ້າຂອງ tx ນີ້ (tx ແບບນີ້ແກ້ ຫຼື ລຶບເອງບໍ່ໄດ້)
export const ownerOf = t => { const c = t.carry && get('carry', t.carry); return c && (c.settles || []).some(s => s.tx === t.id) ? c : null; };
// ຍອດຍົກທີ່ຕັດໃນຊ່ວງເວລາ, ສະເພາະທີ່ກະທົບຍອດເຫຼືອ
export const settledIn = (kind, from, to, cur) => S.carry.filter(c => c.kind === kind && c.cur === cur)
  .flatMap(c => (c.settles || []).filter(s => modeOf(c, s) === DEF[c.kind] && s.date >= from && s.date <= to).map(s => ({ ...s, carry: c }))).sort((a, b) => b.date.localeCompare(a.date));
