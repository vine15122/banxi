// report.js — ຄິດຍອດ, Excel, PDF
import { S, nameOf } from './db.js';
import { settledIn, KIND, MODE, modeOf, rest, settled, status } from './carry.js';
import { money, dmy, CUR, rateText, addDays, addMonths, monthEnd } from './parser.js';
import { goalAt, needMonthly, limitAt, perDay } from './goals.js';
const r2 = n => Math.round(n * 100) / 100, add = l => r2(l.reduce((a, x) => a + x.amount, 0));

const net = l => r2(l.reduce((a, t) => a + (t.back ? -t.amount : t.amount), 0));
export const live = () => S.tx.filter(t => !t.del);
export function pick(type, from, to, f = {}) {
  const q = (f.q || '').toLowerCase();
  return live().filter(t => t.type === type && t.date >= from && t.date <= to && (!f.cur || t.cur === f.cur) && (!f.acc || t.acc === f.acc) && (!f.cat || t.cat === f.cat)
    && (!q || `${t.note} ${nameOf('cat', t.cat)} ${nameOf('acc', t.acc)} ${t.amount} ${money(t.amount, t.cur)}`.toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || '') || (b.at || 0) - (a.at || 0));
}
export function totals(from, to, cur = 'LAK', f = {}) {
  const g = t => add(pick(t, from, to, { ...f, cur }));
  const sv = pick('save', from, to, { ...f, cur });
  // saveC = ອອມ/ຖອນ ທີ່ມາຈາກຍອດຍົກ: ເປັນເງິນອອມ ແຕ່ບໍ່ກະທົບຍອດເຫຼືອ
  const o = { in: g('in'), out: g('out'), save: net(sv.filter(t => !t.carry)), saveC: net(sv.filter(t => t.carry)), plus: 0, minus: 0 };
  if (!f.acc) { o.plus = add(settledIn('plus', from, to, cur)); o.minus = add(settledIn('minus', from, to, cur)); }
  o.fxOut = add(fxRows('out', from, to, { cur, acc: f.acc })); o.fxIn = add(fxRows('in', from, to, { cur, acc: f.acc })); o.fx = r2(o.fxIn - o.fxOut);
  o.left = r2(o.in - o.out - o.save + o.plus - o.minus + o.fx);
  return o;
}
export const curUsed = () => Object.keys(CUR).filter(c => c === 'LAK' || live().some(t => t.cur === c || t.toCur === c) || S.carry.some(x => x.cur === c));
export const savedAt = (to, cur) => net(live().filter(t => t.type === 'save' && t.to === to && t.cur === cur));   // ເງິນອອມສະສົມ
// ແລກເງິນ 1 tx = ລາຍຈ່າຍຂອງສະກຸນທີ່ໃຫ້ (out) + ລາຍຮັບຂອງສະກຸນທີ່ໄດ້ (in). ແຍກກຸ່ມ, ບໍ່ປົນກັບລາຍຮັບ-ລາຍຈ່າຍປົກກະຕິ
export const fxRows = (k, from, to, f = {}) => pick('fx', from, to).map(t => k === 'in' ? { ...t, cur: t.toCur, amount: t.toAmount, acc: t.toAcc } : t).filter(t => (!f.cur || t.cur === f.cur) && (!f.acc || t.acc === f.acc));
// ບ່ອນອອມ ແຍກແຖວຕາມສະກຸນ, ສະເພາະທີ່ມີຍອດ
export const places = () => S.acc.filter(x => x.save).flatMap(x => Object.keys(CUR).map(c => [x.name, c, savedAt(x.id, c)])).filter(x => x[2]);
// ໜ້າອອມຂອງສະກຸນໜຶ່ງ. ອອມແລ້ວ = ອອມ − ຖອນ, ລວມທີ່ມາຈາກຍອດຍົກ
export function savings(cur, day) {
  const ym = day.slice(0, 7), y = day.slice(0, 4), G = S.meta.goals, sum = (a, z) => net(pick('save', a, z, { cur }));
  const hist = [...Array(12)].map((_, i) => { const k = addMonths(ym, -i); return { ym: k, saved: sum(k + '-01', monthEnd(k)), goal: goalAt(G, cur, 'm', k) }; });
  const year = { saved: sum(y + '-01-01', y + '-12-31'), goal: goalAt(G, cur, 'y', y) };
  return { month: hist[0], year, need: needMonthly(year.goal, sum(y + '-01-01', addMonths(ym, -1) + '-31'), +ym.slice(5), cur), hist };
}
// ເງິນໃຊ້ໄດ້ຂອງສະກຸນໜຶ່ງ ໃນເດືອນຂອງ day. set = ລອງຕັ້ງຄ່າກ່ອນບັນທຶກ
export function spendable(day, cur, set) {
  const ym = day.slice(0, 7), a = ym + '-01', z = monthEnd(ym), t = totals(a, z, cur), L = set || limitAt(S.meta.limits, cur, ym), goal = goalAt(S.meta.goals, cur, 'm', ym);
  const carried = add(pick('save', a, z, { cur }).filter(x => x.carry && !x.back));   // ສະເພາະທີ່ເອົາເຂົ້າ: ສະສາງດ້ວຍເງິນອອມ ບໍ່ເຮັດໃຫ້ວົງເງິນຫຼຸດ
  const reserve = r2(Math.max(Math.max(goal - carried, 0), t.save)), manual = L.mode === 'manual';
  const limit = r2(manual ? L.amount - t.minus : t.in + t.plus - t.minus + t.fxIn - t.fxOut - reserve);
  const before = day > a ? add(pick('out', a, addDays(day, -1), { cur })) : 0, spent = add(pick('out', day, day, { cur }));
  const state = manual ? (limit > 0 ? 'ok' : 'none') : !(t.in || t.plus || t.fxIn) ? 'unset' : limit > 0 ? 'ok' : 'none';
  const why = state !== 'none' ? '' : manual ? 'ຍອດຍົກຫັກຕໍ່ ຫຼາຍກວ່າຈຳນວນທີ່ຕັ້ງ' : r2(limit + reserve) <= 0 ? 'ຍົກຫັກຕໍ່ ແລະ ແລກອອກ ຫຼາຍກວ່າລາຍຮັບ' : reserve > t.save ? 'ລາຍຮັບຍັງບໍ່ພໍເປົ້າອອມ' : 'ອອມໄປໝົດລາຍຮັບແລ້ວ';
  return { ...perDay({ limit: Math.max(0, limit), before, spent, days: +z.slice(8), day: +day.slice(8), cur }), limit, before, spent, total: +z.slice(8), state, why, manual, amount: L.amount, only: !!L.only, goal, carried, reserve, t };
}
export function byCat(list) {
  const m = {}; list.forEach(t => { m[t.cat] = r2((m[t.cat] || 0) + t.amount); });
  const sum = add(list) || 1;
  return Object.entries(m).map(([cat, amount]) => ({ cat, amount, pct: amount / sum * 100 })).sort((a, b) => b.amount - a.amount);
}
export function lotterySum(from, to) {
  const L = live().filter(t => t.date >= from && t.date <= to), sold = L.filter(t => t.cat === 'lottery' && t.type === 'in'), withBill = sold.filter(t => t.lot);
  const pass = L.filter(t => t.type === 'pass' && t.cur === 'LAK');
  const full = r2(withBill.reduce((a, t) => a + t.lot.full, 0)), paid = add(pass.filter(t => t.kind === 'cust'));
  return { income: add(sold), full, paid, gap: r2(full - paid), prizeIn: add(pass.filter(t => t.kind === 'prize' && t.dir === 'in')), prizeOut: add(pass.filter(t => t.kind === 'prize' && t.dir === 'out')), sold, pass, noBill: sold.length - withBill.length };
}

/* ---------- ສົ່ງອອກ ---------- */
export async function share(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; if (e.name === 'NotAllowedError') return { again: () => share(blob, name) }; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
}
const label = (from, to) => `${dmy(from)} – ${dmy(to)}`, fname = (what, from, to, ext) => `banxi-${what}-${from}_${to}.${ext}`;
const TITLE = { all: 'ລາຍຮັບ-ລາຍຈ່າຍ', in: 'ລາຍຮັບ', out: 'ລາຍຈ່າຍ' };

function xl() { return self.XLSX ? 0 : new Promise((ok, no) => { const s = document.createElement('script'); s.src = './lib/xlsx.mini.min.js'; s.onload = ok; s.onerror = () => no(Error('ໂຫຼດຕົວສ້າງ Excel ບໍ່ໄດ້')); document.head.append(s); }); }
export async function toExcel(what, from, to) {
  await xl();
  const wb = XLSX.utils.book_new();
  const sheet = (name, rows, w) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = w.map(x => ({ wch: x }));
    for (const k in ws) if (ws[k].t === 'n' && !ws[k].z) ws[k].z = Number.isInteger(ws[k].v) ? '#,##0' : '#,##0.00'; XLSX.utils.book_append_sheet(wb, ws, name); };
  const H = ['ວັນທີ', 'ເວລາ', 'ໝວດ', 'ລາຍລະອຽດ', 'ບັນຊີ', 'ຈຳນວນ', 'ສະກຸນເງິນ'], W = [12, 10, 20, 38, 14, 16, 10];
  const xd = s => ({ t: 'n', v: Date.parse(s + 'T00:00:00Z') / 864e5 + 25569, z: 'dd/mm/yyyy' });
  const row = t => [xd(t.date), t.time || '', nameOf('cat', t.cat), t.note || '', nameOf('acc', t.acc), t.amount, t.cur];
  if (what === 'all') sheet('ສະຫຼຸບ', [['ຊ່ວງ', label(from, to)], [], ['ສະກຸນເງິນ', 'ລາຍຮັບ', 'ລາຍຈ່າຍ', 'ອອມ', 'ຍົກຕໍ່ທີ່ຕັດ', 'ຍົກຫັກຕໍ່ທີ່ຕັດ', 'ແລກເຂົ້າ', 'ແລກອອກ', 'ຍັງເຫຼືອ', 'ອອມຈາກຍອດຍົກ (ບໍ່ກະທົບຍອດເຫຼືອ)'],
    ...curUsed().map(c => { const s = totals(from, to, c); return [c, s.in, s.out, s.save, s.plus, s.minus, s.fxIn, s.fxOut, s.left, s.saveC]; })], [14, 16, 16, 16, 16, 18, 16, 16, 16, 34]);
  for (const k of ['in', 'out']) if (what === 'all' || what === k) { const X = fxRows(k, from, to).reverse(); sheet(TITLE[k], [H, ...pick(k, from, to).reverse().map(row), ...(X.length ? [[], ['ແລກເງິນ (ແຍກຈາກລາຍການປົກກະຕິ)'], ...X.map(t => { const r = row(t); r[2] = 'ແລກເງິນ'; return r; })] : [])], W); }
  if (what === 'all') {
    sheet('ອອມ', [H, ...pick('save', from, to).reverse().map(t => [xd(t.date), t.time || '', t.back ? 'ຖອນ' : 'ອອມ', t.note || '', nameOf('acc', t.to), t.back ? -t.amount : t.amount, t.cur])], W);
    sheet('ແລກເງິນ', [['ວັນທີ', 'ເວລາ', 'ໃຫ້', 'ສະກຸນ', 'ບັນຊີ', 'ໄດ້', 'ສະກຸນ', 'ບັນຊີ', 'ອັດຕາ', 'ລາຍລະອຽດ'], ...pick('fx', from, to).reverse().map(t => [xd(t.date), t.time || '', t.amount, t.cur, nameOf('acc', t.acc), t.toAmount, t.toCur, nameOf('acc', t.toAcc), rateText(t.cur, t.amount, t.toCur, t.toAmount, t.rate), t.note || ''])], [12, 10, 16, 8, 14, 16, 8, 14, 22, 30]);
    sheet('ຫວຍ', [['ວັນທີ', 'ງວດ', 'ຍອດເຕັມ', 'ສ່ວນຫຼຸດ', 'ຄູປອງ', 'ຈ່າຍຈິງ', 'ລາຍຮັບ', 'ໝາຍເຫດ'], ...lotterySum(from, to).sold.sort((a, b) => a.date.localeCompare(b.date)).map(t => [xd(t.date), t.lot?.draw || '', t.lot?.full ?? '', t.lot?.disc ?? '', t.lot?.coupon ?? '', t.lot?.paid ?? '', t.amount, t.lot?.est ? 'ປະເມີນ' : ''])], [12, 10, 14, 14, 12, 14, 14, 12]);
    sheet('ຍອດຍົກ', [['ວັນທີ', 'ປະເພດ', 'ລາຍການ', 'ຍອດຕັ້ງ', 'ຕັດແລ້ວ', 'ຍັງຄ້າງ', 'ສະກຸນເງິນ', 'ສະຖານະ', ...Object.values(MODE)], ...S.carry.map(c => [xd(c.date), KIND[c.kind], c.name, c.amount, settled(c), rest(c), c.cur, status(c), ...Object.keys(MODE).map(m => add((c.settles || []).filter(s => modeOf(c, s) === m)) || '')])], [12, 14, 32, 14, 14, 14, 10, 14, 18, 14, 18, 20]);
  }
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return share(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fname(what === 'all' ? 'all' : what, from, to, 'xlsx'));
}

// PDF: ແຕ້ມລົງ canvas ເພື່ອໃຫ້ສະຫຼະ/ວັນນະຍຸດລາວວາງຖືກ ແລ້ວຫໍ່ເປັນ PDF
export async function toPdf(what, from, to) {
  await Promise.all(['400', '700'].flatMap(w => [document.fonts.load(`${w} 20px Lao`, 'ລາວ'), document.fonts.load(`${w} 20px Lao`, 'A1')]));
  const W = 1240, H = 1754, M = 90, pages = []; let c, x, y;
  const text = (s, px, py, { size = 22, w = 400, col = '#17211c', al = 'left', max } = {}) => { x.font = `${w} ${size}px Lao, sans-serif`; x.fillStyle = col; x.textAlign = al; s = String(s); if (max) while (s.length > 1 && x.measureText(s).width > max) s = s.slice(0, -2) + '…'; x.fillText(s, px, py); };
  const line = (py, col = '#d5dcd6', h = 1.5) => { x.fillStyle = col; x.fillRect(M, py, W - 2 * M, h); };
  const page = () => { c = document.createElement('canvas'); c.width = W; c.height = H; x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); pages.push(c); y = M + 20; };
  const need = h => { if (y + h > H - 100) page(); };
  page();
  text(what === 'all' ? 'ບັນຊີລາຍຮັບ-ລາຍຈ່າຍ' : `ລາຍງານ${TITLE[what]}`, M, y + 20, { size: 40, w: 700 }); y += 66; text(label(from, to), M, y, { size: 24, col: '#5c6a62' }); y += 44;
  const car = s => what === 'in' ? s.plus : s.minus, xc = s => what === 'in' ? s.fxIn : s.fxOut;
  for (const cur of curUsed()) {
    const s = totals(from, to, cur), rows = what === 'all' ? [['ລາຍຮັບ', s.in], ['ລາຍຈ່າຍ', -s.out], ['ອອມ', -s.save], ['ຍົກຕໍ່ທີ່ຕັດ', s.plus], ['ຍົກຫັກຕໍ່ທີ່ຕັດ', -s.minus], ['ແລກເຂົ້າ', s.fxIn], ['ແລກອອກ', -s.fxOut]].filter(r => r[1]) : [[TITLE[what], s[what]], ...(car(s) || xc(s) ? [['ຍອດຍົກທີ່ນຳເຂົ້າ', car(s)], ['ແລກເງິນ', xc(s)], ['ລວມ', r2(s[what] + car(s) + xc(s))]].filter(r => r[1]) : [])], sc = what === 'all' && s.saveC;
    if (!rows.some(r => r[1]) && !sc) continue;
    need(rows.length * 40 + 120); line(y); y += 38;
    for (const [n, v] of rows) { text(n, M, y); text(money(v, cur), W - M, y, { al: 'right' }); y += 38; }
    if (what === 'all') { text(`ຍັງເຫຼືອ (${CUR[cur]})`, M, y + 4, { w: 700, size: 26 }); text(money(s.left, cur), W - M, y + 4, { al: 'right', w: 700, size: 26 }); y += 44; }
    if (sc) { text('ອອມຈາກຍອດຍົກ (ບໍ່ກະທົບຍອດເຫຼືອ)', M, y, { size: 19, col: '#5c6a62' }); text(money(sc, cur), W - M, y, { al: 'right', size: 19, col: '#5c6a62' }); y += 38; }
  }
  for (const k of ['in', 'out']) if (what === 'all' || what === k) {
    const L = pick(k, from, to).reverse(), X = fxRows(k, from, to).reverse(); if (!L.length && !X.length) continue;
    const col = k === 'in' ? '#0b6e45' : '#b3261e';
    need(180); y += 40; text(TITLE[k], M, y, { size: 30, w: 700, col }); y += 18; line(y, col, 3); y += 36;
    for (const cur of curUsed()) for (const b of byCat(L.filter(t => t.cur === cur))) { need(40); text(nameOf('cat', b.cat) || 'ບໍ່ລະບຸ', M, y, { size: 21 }); text(money(b.amount, cur), W - M, y, { al: 'right', size: 21, w: 700 }); y += 36; }
    y += 8; line(y); y += 34;
    for (const t of [...L, ...X]) { need(36); if (t === X[0]) { y += 10; need(80); text('ແລກເງິນ (ແຍກຈາກລາຍການປົກກະຕິ)', M, y, { size: 21, w: 700 }); y += 36; } text(dmy(t.date), M, y, { size: 19, col: '#5c6a62' }); text(t.type === 'fx' ? 'ແລກເງິນ' : nameOf('cat', t.cat), M + 150, y, { size: 19, max: 210 }); text(t.note || '', M + 380, y, { size: 19, max: 440 }); text(money(t.amount, t.cur), W - M, y, { size: 19, al: 'right' }); y += 34; }
  }
  pages.forEach((p, i) => { c = p; x = p.getContext('2d'); text(`${i + 1} / ${pages.length}`, W / 2, H - 50, { size: 18, al: 'center', col: '#5c6a62' }); });
  const jpgs = await Promise.all(pages.map(p => new Promise(r => p.toBlob(async b => r(new Uint8Array(await b.arrayBuffer())), 'image/jpeg', .85))));
  const enc = new TextEncoder(), parts = [], off = []; let len = 0;
  const w = u => { u = typeof u === 'string' ? enc.encode(u) : u; parts.push(u); len += u.length; }, obj = (n, f) => { off[n] = len; w(`${n} 0 obj\n`); f(); w('\nendobj\n'); };
  w('%PDF-1.4\n');
  obj(1, () => w('<</Type/Catalog/Pages 2 0 R>>'));
  obj(2, () => w(`<</Type/Pages/Count ${jpgs.length}/Kids[${jpgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
  jpgs.forEach((j, i) => { const n = 3 + i * 3, cm = 'q 595 0 0 842 0 0 cm /I Do Q';
    obj(n, () => w(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${n + 1} 0 R/Resources<</XObject<</I ${n + 2} 0 R>>>>>>`));
    obj(n + 1, () => w(`<</Length ${cm.length}>>stream\n${cm}\nendstream`));
    obj(n + 2, () => { w(`<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`); w(j); w('\nendstream'); }); });
  const start = len; w(`xref\n0 ${off.length}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${off.length}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  return share(new Blob(parts, { type: 'application/pdf' }), fname(what, from, to, 'pdf'));
}
