// review.js — ລາຍການທີ່ຢືນຢັນໃນໜ້າກວດສະລິບ → ສິ່ງທີ່ຕ້ອງຂຽນ. ບໍ່ແຕະ DB: ຜິດພາດບ່ອນໃດ ກໍຍັງບໍ່ມີຫຍັງຖືກບັນທຶກ
import { S, get, uid } from './db.js';
import { settlePlan, rest } from './carry.js';
import { fxSides, lotRules, matchRule, similar } from './rules.js';

// ຄືນ { puts, dels } ໃຫ້ writeAll() ຂຽນເທື່ອດຽວ. all = ທຸກລາຍການ ລວມອັນທີ່ "ມີແລ້ວ" (ເພື່ອຜູກສະລິບກັບບິນ)
export function slipPlan(L, all = L, at = Date.now()) {
  const tx = [], del = [], rule = [], carry = new Map(), now = id => carry.get(id) || get('carry', id);
  const cut = (c, s) => { const p = settlePlan(c, s); tx.push(...p.puts.tx); carry.set(c.id, p.puts.carry[0]); };
  for (const it of L) {
    const mg = it.dup === 'maybe' && it.merge, b = { id: it.old || (mg ? it.dupT.id : uid()), at: at++, date: it.date, time: it.time, cur: it.cur, acc: it.acc, note: it.note.trim(), raw: it.raw, amount: it.raw, ref: it.ref, dir: it.dir, src: 'slip' };
    if (it.act === 'carry') {
      const c = now(it.carry); if (!c) throw Error('ເລືອກຍອດຍົກທີ່ຈະຕັດກ່ອນ');
      if (it.raw > rest(c)) throw Error(`"${b.note || c.name}": ຈຳນວນໃນສະລິບຫຼາຍກວ່າຍອດທີ່ຍັງຄ້າງ. ຍັງບໍ່ໄດ້ບັນທຶກຫຍັງ`);
      cut(c, { amount: it.raw, raw: it.raw, date: it.date, time: it.time, ref: it.ref, note: it.note }); if (it.old || mg) del.push(b.id);
    } else if (it.act === 'lottery') {
      const o = it.dup === 'upd' ? { id: it.dupT.id, at: it.dupT.at, ref: it.dupT.ref, acc: it.dupT.acc, time: it.dupT.time || it.time, billTime: it.time } : it.slip ? { time: it.slip.time, ref: it.slip.ref, billTime: it.time } : {};
      tx.push({ ...b, ...o, type: 'in', cat: 'lottery', dir: 'out', amount: it.lot.full - it.raw, lot: { ...it.lot, rule: it.rule || lotRules()[0]?.id } });
    } else if (it.act === 'customer') {
      tx.push({ ...b, type: 'pass', kind: 'cust', dir: 'in' });
      const c = it.debt && now(it.debt); if (c && rest(c) > 0) cut(c, { amount: Math.min(it.raw, rest(c)), date: it.date, note: '', tx: b.id });
    } else if (it.act === 'prize') tx.push({ ...b, type: 'pass', kind: 'prize', dir: it.dir || 'in' });
    else if (it.act === 'fx') tx.push({ ...b, type: 'fx', ...fxSides(it) });
    else if (it.act === 'margin') tx.push({ ...b, type: 'in', cat: 'margin', amount: it.margin });
    else if (it.act === 'save') tx.push({ ...b, type: 'save', to: it.to, back: it.dir === 'in' });
    else tx.push({ ...b, type: it.act, cat: it.act === 'skip' ? undefined : it.cat });
    if (it.keep && it.name && !matchRule(it) && !rule.some(r => similar(r.names, it.name) === 1)) rule.push({ id: uid(), names: it.name.replace(/,/g, ' '), accts: it.acct && it.acct.replace(/\D/g, '').length > 7 ? it.acct : '', action: it.act, cat: ['in', 'out'].includes(it.act) ? it.cat : undefined, ...(it.act === 'lottery' && { rates: get('rule', it.rule)?.rates || [] }) });
  }
  // ສະລິບຂອງບິນທີ່ບັນທຶກແລ້ວ: ຈື່ເວລາ ແລະ ເລກອ້າງອີງໄວ້ກັບບິນ, ຍອດບໍ່ປ່ຽນ
  for (const it of all) if (it.link && it.dup === 'same') { const t = get('tx', it.link); if (t && !tx.some(x => x.id === t.id)) tx.push({ ...t, time: it.time, billTime: t.billTime || t.time, ref: t.ref || it.ref }); }
  return { puts: { tx, carry: [...carry.values()], rule }, dels: { tx: del } };
}
