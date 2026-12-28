// carry.js — ຍອດຍົກ: minus = ຍົກຫັກຕໍ່, plus = ຍົກຕໍ່ເປັນລາຍຮັບ, cust = ລູກຄ້າຄ້າງຄ່າຫວຍ
import { S, put, uid } from './db.js';
export const KIND = { minus: 'ຍົກຫັກຕໍ່', plus: 'ຍົກຕໍ່', cust: 'ລູກຄ້າຄ້າງ' };
const r2 = n => Math.round(n * 100) / 100;
export const settled = c => r2((c.settles || []).reduce((a, s) => a + s.amount, 0));
export const rest = c => r2(c.amount - settled(c));
export const status = c => rest(c) <= 0 ? 'ຕັດໝົດແລ້ວ' : settled(c) ? 'ຕັດບາງສ່ວນ' : 'ຍັງບໍ່ຕັດ';
export const openList = kinds => S.carry.filter(c => kinds.includes(c.kind) && rest(c) > 0).sort((a, b) => b.date.localeCompare(a.date));
export async function settle(c, s) {
  if (!(s.amount > 0) || s.amount > rest(c)) throw Error('ຈຳນວນຕ້ອງບໍ່ເກີນຍອດທີ່ຍັງຄ້າງ');
  return put('carry', { ...c, settles: [...(c.settles || []), { id: uid(), ...s }] });
}
export const unsettle = (c, sid) => put('carry', { ...c, settles: c.settles.filter(s => s.id !== sid) });
// ຍອດຍົກທີ່ຕັດໃນຊ່ວງເວລາ
export const settledIn = (kind, from, to, cur) => S.carry.filter(c => c.kind === kind && c.cur === cur)
  .flatMap(c => (c.settles || []).filter(s => s.date >= from && s.date <= to).map(s => ({ ...s, carry: c }))).sort((a, b) => b.date.localeCompare(a.date));
