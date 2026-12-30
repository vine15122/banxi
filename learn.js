// learn.js — ຮຽນຈາກການແກ້ຂອງຜູ້ໃຊ້ໃນໜ້າກວດສະລິບ. ບໍ່ຮຽນຈຳນວນເງິນ ຫຼື ວັນທີ
// meta.learn = { names: { ຊື່ທີ່ OCR ອ່ານ: { from, to, at } }, picks: { 'out|ຊື່': { name, dir, act, cat, n, at } } }
import { norm, similar } from './rules.js';

export const NEED = 2, MAX = 400;                           // ເລືອກຄືກັນຈັກເທື່ອຈຶ່ງແນະນຳ / ຈື່ໄດ້ຫຼາຍສຸດຕໍ່ຊະນິດ
const ACTS = ['out', 'in', 'skip', 'customer', 'prize'];    // ອັນອື່ນຕ້ອງໃສ່ຕົວເລກ ຫຼື ເລືອກຍອດເພີ່ມ
const NONE = ['none', 'inone'];
// ລາຍການບໍ່ມີຊື່ຄົນ ແຕ່ຄວາມໝາຍຄືເກົ່າສະເໝີ. "ຊຳລະເງິນ (JDB)" ບໍ່ຢູ່ໃນນີ້ ເພາະບໍ່ຮູ້ຜູ້ຮັບ
const FIXED = /^(ຖອນເງິນ ATM|ຍົກເລີກຖອນເງິນ ATM|ເງິນເດືອນ|ເງິນຄືນ QR|.*CREDIT INTEREST)$/;
const label = it => it.name || (FIXED.test(it.note0 ?? it.note ?? '') ? it.note0 ?? it.note : '');
const keyOf = it => { const k = norm(label(it)); return k && it.dir ? `${it.dir}|${k}` : ''; };
const trim = o => Object.fromEntries(Object.entries(o).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, MAX));

// ກ່ອນສະແດງ: ໃສ່ຊື່ທີ່ເຄີຍແກ້. ocr = ຊື່ທີ່ອ່ານໄດ້ແທ້
export function fixName(learn, it) {
  it.ocr = it.name; const f = it.name && learn?.names?.[norm(it.name)];
  if (f && f.to !== it.name) { if (it.note?.startsWith(it.name)) it.note = f.to + it.note.slice(it.name.length); it.name = f.to; it.fixed = true; }
  it.note0 = it.note; return it;
}
// ຜູ້ໃຊ້ແກ້ລາຍລະອຽດ → ຊື່ທີ່ຖືກ. ຕ້ອງຄ້າຍຊື່ເກົ່າ: "ຊື້ເຂົ້າທ່ຽງ" ແມ່ນບັນທຶກສ່ວນຕົວ, ບໍ່ແມ່ນການແກ້ຊື່
export function nameFrom(it) {
  if (!it.ocr || !it.typed) return '';
  const tail = it.memo ? ` · ${it.memo}` : '', s = (tail && it.note.endsWith(tail) ? it.note.slice(0, -tail.length) : it.note).trim();
  return s && s !== it.name && similar(it.name, s) >= .6 && Math.abs(norm(s).length - norm(it.name).length) <= Math.max(3, norm(it.name).length * .3) ? s : '';
}
export function suggest(learn, it) { const p = learn?.picks?.[keyOf(it)]; return p?.n >= NEED ? p : null; }
// ຫຼັງບັນທຶກ. ໜຶ່ງເທື່ອບັນທຶກ = ນັບໜຶ່ງຕໍ່ຊື່; ໃນຊຸດດຽວກັນເລືອກຕ່າງກັນ → ບໍ່ແນ່ນອນ, ເລີກແນະນຳ
export function study(learn, items, at) {
  const names = { ...learn?.names }, picks = { ...learn?.picks }, seen = {};
  for (const it of items) {
    const to = it.renamed; if (to && it.ocr) { const k = norm(it.ocr); if (to === it.ocr) delete names[k]; else names[k] = { from: it.ocr, to, at }; }
    const k = keyOf(it); if (!k || it.fee || it.by || it.cut || !ACTS.includes(it.act)) continue;
    (seen[k] ||= []).push(it);
  }
  for (const [k, L] of Object.entries(seen)) {
    const it = L[0], cat = ['in', 'out'].includes(it.act) ? it.cat : undefined, p = picks[k];
    if (L.some(x => x.act !== it.act || (cat && x.cat !== cat))) { delete picks[k]; continue; }
    if (it.act === 'out' && NONE.includes(cat)) { if (p && p.act !== 'out') delete picks[k]; continue; }   // ບໍ່ໄດ້ເລືອກໝວດ = ບໍ່ມີຫຍັງໃຫ້ຮຽນ
    picks[k] = { name: label(it), dir: it.dir, act: it.act, cat, n: p && p.act === it.act && p.cat === cat ? p.n + 1 : 1, at };
  }
  return { names: trim(names), picks: trim(picks) };
}
