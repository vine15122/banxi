// rules.js — ກົດຕາມບັນຊີ, % ບໍລິສັດຫວຍ, ການກັນນັບຊ້ຳ
import { S } from './db.js';
import { parseNum, parseRate, fxPair } from './parser.js';

export const ACTIONS = {
  out: 'ລາຍຈ່າຍ', in: 'ລາຍຮັບ', lottery: 'ຂາຍຫວຍ', customer: 'ລູກຄ້າຈ່າຍຄ່າຫວຍ', prize: 'ເງິນລາງວັນລູກຄ້າ',
  margin: 'ສ່ວນຕ່າງ', carry: 'ຕັດຍອດຍົກ', save: 'ອອມ', fx: 'ແລກເງິນ', skip: 'ບໍ່ບັນທຶກ'
};
export const norm = s => String(s || '').normalize('NFC').toLowerCase()
  .replace(/ໍາ/g, 'ຳ').replace(/ໍ([່-໋])າ/g, '$1ຳ').replace(/([່-໋])ໍາ/g, '$1ຳ').replace(/ຫນ/g, 'ໜ').replace(/ຫມ/g, 'ໝ').replace(/[\s.,()'"\-_/|:]/g, '');
const grams = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; };
export function similar(a, b) {                             // 0–1 (Dice)
  a = norm(a); b = norm(b);
  if (!a || !b) return 0;
  if (a === b || (b.length > 4 && a.includes(b)) || (a.length > 6 && b.includes(a))) return 1;
  const A = grams(a), B = grams(b); let hit = 0;
  A.forEach((n, g) => { hit += Math.min(n, B.get(g) || 0); });
  return 2 * hit / Math.max(1, a.length + b.length - 2);
}
// ເລກບັນຊີອາດຖືກປິດດ້ວຍ x: ທຽບຫົວ ແລະ ທ້າຍ
export function sameAcct(a, b) {
  const c = s => String(s || '').toLowerCase().replace(/[^0-9x]/g, '');
  a = c(a); b = c(b);
  if (a.replace(/x/g, '').length < 4 || b.replace(/x/g, '').length < 4) return false;
  if (!/x/.test(a + b)) return a === b || (Math.min(a.length, b.length) >= 6 && (a.endsWith(b) || b.endsWith(a)));
  const head = s => s.split('x')[0], tail = s => s.split('x').pop();
  const h = Math.min(head(a).length, head(b).length), t = Math.min(tail(a).length, tail(b).length);
  return h + t >= 4 && a.slice(0, h) === b.slice(0, h) && (t === 0 || a.slice(-t) === b.slice(-t));
}
// ຄືນ { rule, sure } — sure=false ແປວ່າຊື່ພຽງໃກ້ຄຽງ, ຕ້ອງໃຫ້ຄົນຢືນຢັນ
export function matchRule({ name, acct }) {
  let best = null, score = 0;
  for (const r of S.rule) {
    let s = Math.max(0, ...String(r.names || '').split(',').map(n => n.trim()).filter(Boolean).map(n => similar(name, n)));
    if (acct && String(r.accts || '').split(',').some(a => sameAcct(acct, a))) s = 1;
    if (s > score) { score = s; best = r; }
  }
  return score >= 0.7 ? { rule: best, sure: score >= 0.88 && !best.confirm } : null;
}
export function rateOn(rule, date) {                        // % ທີ່ໃຊ້ໃນວັນນັ້ນ
  const list = [...(rule?.rates || [])].sort((a, b) => (a.from || '').localeCompare(b.from || ''));
  return list.filter(r => !r.from || r.from <= date).pop() || list[0] || { disc: 0, coupon: 0 };
}
// ຈາກຍອດຈ່າຍຈິງ → ຍອດເຕັມ ແລະ ສ່ວນຫຼຸດ (ຄູປອງຫັກຈາກຍອດຫຼັງຫຼຸດ)
export function fromPaid(paid, rate, useCoupon = true) {
  const k = (1 - rate.disc / 100) * (1 - (useCoupon ? rate.coupon || 0 : 0) / 100);
  return split(Math.round(paid / k), rate, useCoupon, paid);
}
export function fromFull(full, rate, useCoupon = true) { return split(full, rate, useCoupon); }
function split(full, rate, useCoupon, paid) {
  const disc = Math.round(full * rate.disc / 100);
  const coupon = paid === undefined ? Math.round((full - disc) * (useCoupon ? rate.coupon || 0 : 0) / 100) : full - disc - paid;
  return { full, disc, coupon, paid: paid ?? full - disc - coupon };
}
export const lotRules = () => S.rule.filter(r => r.action === 'lottery');

const sec = t => { const [h, m, s] = (t || '').split(':').map(Number); return h * 3600 + m * 60 + (s || 0); };
// ສະລິບ 1 ໃບ + ອີກຝັ່ງທີ່ຜູ້ໃຊ້ໃສ່ (it.fx) → ສອງຝັ່ງຂອງການແລກເງິນ. ເງິນເຂົ້າ = ຝັ່ງທີ່ໄດ້
export function fxSides(it) {
  const o = { cur: it.fx.cur, amount: parseNum(it.fx.str, it.fx.cur) || 0, acc: it.fx.acc }, [a, b] = it.dir === 'in' ? [o, { cur: it.cur, amount: it.raw, acc: it.acc }] : [{ cur: it.cur, amount: it.raw, acc: it.acc }, o];
  const rate = a.cur !== b.cur && (it.fx.x || parseRate(it.fx.rate || '', fxPair(a.cur, b.cur)[1]));
  return { cur: a.cur, amount: a.amount, acc: a.acc, toCur: b.cur, toAmount: b.amount, toAcc: b.acc, ...(rate > 0 && { rate }) };
}
// ສະລິບຂອງການແລກທີ່ຈົດແລ້ວ: ທຽບກັບຝັ່ງດຽວກັນ (ອອກ = ໃຫ້, ເຂົ້າ = ໄດ້)
function fxDup(it, t) {
  const inn = it.dir === 'in'; if (t.date !== it.date || (inn ? t.toCur : t.cur) !== it.cur || (inn ? t.toAmount : t.amount) !== it.raw) return '';
  if (t.dir && t.dir === it.dir) { if ((t.ref && t.ref === it.ref) || (t.time && it.time && Math.abs(sec(t.time) - sec(it.time)) < 2)) return 'same'; if (t.time && it.time) return ''; }
  return 'maybe';
}
// ເລກອ້າງອີງດຽວກັນ ເຖິງ OCR ສັບສົນ 0/O, 1/I/|, 5/S, 8/B
const rk = s => String(s || '').toUpperCase().replace(/[OQ]/g, '0').replace(/[IL|]/g, '1').replace(/S/g, '5').replace(/B/g, '8');
const sameRef = (a, b) => [a, b].every(x => /^[A-Z0-9|-]{9,}(-fee)?$/.test(x || '')) && rk(a) === rk(b);
// ລາຍການທີ່ຖືກຂອບຮູບຕັດ: ຫາອັນເຕັມໃນຮູບອື່ນ ຫຼື ທີ່ບັນທຶກແລ້ວ
export function cutDup(it, list) {
  return !it.cut ? null : list.find(t => t !== it && !t.del && !t.cut && (t.time || t.src === 'slip') && (!t.img || t.img !== it.img) && t.cur === it.cur && (t.raw ?? t.amount) === it.raw && (!t.dir || t.dir === it.dir)
    && (it.date && !it.miss ? t.date === it.date : !!t.img && t.app === it.app) && (!it.time || t.time === it.time) && (!it.name || !(t.name || t.note) || similar(it.name, t.name || t.note) >= .5)) || null;
}
const gap = (a, b) => Math.abs(sec(a) - sec(b));
const isBill = x => x.kind === 'bill' || x.lot?.est === false;
// ສອງລາຍການຫວຍ ວັນ ແລະ ຍອດດຽວກັນ. ສະລິບ + ບິນ ຫ່າງບໍ່ຮອດ 10 ນາທີ = ການຂາຍດຽວກັນ; ນອກນັ້ນຕ້ອງຖາມ ເພາະອາດເປັນ 2 ບິນແທ້
function lotDup(it, t) {
  if (t.lot.draw && it.lot.draw && t.lot.draw !== it.lot.draw) return '';
  if (!t.time || !it.time) return 'same';
  const full = t.billTime || (t.lot.est === false && t.ref);   // ມີທັງສະລິບ ແລະ ບິນແລ້ວ
  return isBill(it) !== isBill(t) && !full && gap(t.time, it.time) < 600 ? 'same' : 'ask';
}
// ຫາລາຍການຊ້ຳ: 'same' = ອັນດຽວກັນແນ່, 'ask' = ຫວຍ ຕ້ອງຖາມ, 'maybe' = ອາດຊ້ຳ. pair = ຈັບຄູ່ສະລິບກັບບິນ (ໃຊ້ໄດ້ເທື່ອດຽວ)
export function findDup(it, list = S.tx, used = new Set()) {
  let maybe = null, pair = null, ask = null;
  for (const t of list) {
    if (t.del || t === it || (it.id && t.id === it.id)) continue;
    if (t.type === 'fx') { const k = fxDup(it, t); if (k === 'same') return { kind: k, t }; if (k && !used.has(t.id)) maybe ||= { kind: k, t }; continue; }
    if (t.cur !== it.cur) continue;
    const raw = t.raw ?? t.amount;
    if (t.date === it.date && raw === it.raw && !(t.dir && it.dir && t.dir !== it.dir)) {   // ໂອນລະຫວ່າງບັນຊີຕົນເອງ: ອອກ ແລະ ເຂົ້າ ບໍ່ແມ່ນອັນດຽວກັນ
      if (it.time && [t.time, t.billTime].some(x => x && gap(x, it.time) < 2)) return { kind: 'same', t };
      if (sameRef(t.ref, it.ref)) return { kind: 'same', t };
      if (t.lot && it.lot) { const k = used.has(t.id) ? '' : lotDup(it, t); if (k === 'same') pair ||= { kind: k, t, pair: true }; else if (k) ask ||= { kind: k, t }; }
      if (!t.time && !t.lot && !it.lot && !used.has(t.id) && t.type === it.dir) maybe ||= { kind: 'maybe', t };
    }
    if (it.lot && t.cat === 'lottery' && !t.lot && t.date === it.date && Math.abs(t.amount - (it.lot.full - it.lot.paid)) <= t.amount * .06 && !used.has(t.id)) maybe = { kind: 'maybe', t };
  }
  return pair || ask || maybe;
}
// ສະລິບ/ບິນທີ່ເລືອກພ້ອມກັນ: ຕັ້ງ dup ໃຫ້ອັນທີ່ຊ້ຳກັນເອງ. ບິນຢູ່, ສະລິບອອກ
export function pairBatch(items) {
  const done = it => it.dup === 'same' || it.dup === 'upd', as = x => ({ ...x, id: x.key, amount: x.raw }), near = (a, b) => a.raw === b.raw && a.date === b.date && a.cur === b.cur;
  items.forEach((it, i) => {                                 // ຮູບດຽວກັນ ຫຼື ລາຍການດຽວກັນໃນ 2 ຮູບ
    if (done(it) || it.ok) return;                           // ok = ຜູ້ໃຊ້ຕອບແລ້ວວ່າຄົນລະອັນ
    for (const x of items.slice(0, i)) { if (x.cut || !near(x, it) || (x.kind === 'bill') !== (it.kind === 'bill')) continue; const k = findDup(it, [as(x)])?.kind; if (k === 'same') { Object.assign(it, { dup: 'same', dupT: null, dupI: null }); return; } if (k === 'ask' && x.img !== it.img && !done(x) && !it.dup) Object.assign(it, { dup: 'ask', dupT: null, dupI: x }); }
  });
  const used = new Set();
  for (const want of ['same', 'ask']) for (const it of items) {   // ຄູ່ທີ່ແນ່ນອນກ່ອນ, ແລ້ວຈຶ່ງຖາມ
    if (done(it) || it.ok || it.kind === 'bill' || !it.lot || (want === 'ask' && it.dup === 'ask')) continue;
    const x = items.find(x => x.kind === 'bill' && !done(x) && !used.has(x.key) && near(x, it) && findDup(it, [as(x)])?.kind === want);
    if (x) { used.add(x.key); Object.assign(it, { dup: want, dupT: null, dupI: x }); if (want === 'same' && it.time) x.slip = { time: it.time, ref: it.ref }; }
  }
}
// ຜູ້ໃຊ້ຕອບວ່າ "ອັນດຽວກັນ"
export function sameSale(it) {
  const t = it.dupT;
  if (t && isBill(it) && t.lot?.est) it.dup = 'upd';
  else { it.dup = 'same'; if (it.kind !== 'bill' && it.time) { if (t && isBill(t) && !t.billTime) it.link = t.id; else if (it.dupI?.kind === 'bill') it.dupI.slip = { time: it.time, ref: it.ref }; } }
}
