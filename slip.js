// slip.js — OCR ໃນເຄື່ອງ ແລະ ແປຂໍ້ຄວາມຈາກສະລິບເປັນລາຍການ
let worker, base = new URL('./lib/', import.meta.url).href;

function script(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('ໂຫຼດຕົວອ່ານສະລິບບໍ່ໄດ້. ເທື່ອທຳອິດຕ້ອງມີອິນເຕີເນັດ')); document.head.append(s); }); }
export async function ready() {
  if (worker) return worker;
  if (!self.Tesseract) await script(base + 'tess/tesseract.min.js');
  const p = Tesseract.createWorker(['lao', 'eng'], 1, {
    workerPath: base + 'tess/worker.min.js', corePath: base + 'tess', langPath: base + 'tess', workerBlobURL: false, gzip: true, cacheMethod: 'none',
    errorHandler: () => {}
  });
  worker = await p.catch(() => { throw Error('ໂຫຼດຕົວອ່ານສະລິບບໍ່ໄດ້. ກວດອິນເຕີເນັດ ແລ້ວລອງໃໝ່'); });
  await worker.setParameters({ tessedit_pageseg_mode: '6' });
  return worker;
}
// ປັບຮູບ: ເອົາຊ່ອງສີທີ່ມືດສຸດ ເພື່ອໃຫ້ຕົວແດງ/ຂຽວ ກາຍເປັນດຳ.
// asList: ໜ້າ "ຂໍ້ຄວາມ" BCEL → ລຶບວົງກົມໄອຄອນທາງຊ້າຍ ແລະ ເພີ່ມຄວາມເຂັ້ມໃຫ້ເວລາສີເທົາ
export function prepare(src, w, h, asList) {
  const W = Math.min(1400, Math.max(1100, w)), H = Math.round(h * W / w);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(src, 0, 0, W, H);
  const im = x.getImageData(0, 0, W, H), d = im.data, edge = W * .15;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += Math.min(d[i], d[i + 1], d[i + 2]);
  const dark = sum / (d.length / 4) < 95;                    // ໂໝດມືດ → ກັບສີ
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i], g = d[i + 1], b = d[i + 2], mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    let v = dark ? 255 - mx : mn;
    if (asList) { if (!dark && p % W < edge && mx - mn > 60 && mx > 150) v = 255; v = v > 215 ? 255 : Math.max(0, (v - 60) * .7); }
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  x.putImageData(im, 0, 0);
  return c;
}
export async function readImage(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = url;
    await img.decode().catch(() => { throw Error('ເປີດຮູບນີ້ບໍ່ໄດ້'); });
    const w = await ready(), read = async l => (await w.recognize(prepare(img, img.naturalWidth, img.naturalHeight, l))).data.text;
    const first = await read(false), count = t => clean(t).split('\n').filter(l => SIGNED.test(l)).length;
    if (!count(first)) return first;
    const again = await read(true);
    if (count(again) < count(first)) return first;
    // ວົງກົມສະກຸນ (LAK/THB) ຂອງໜ້າ "ການເຄື່ອນໄຫວ" ຖືກລຶບໃນຮອບສອງ → ເອົາຈາກຮອບທຳອິດ
    const c = !/LAK|THB|USD/.test(again) && first.match(/^\W*(LA|TH|US)\w?\b\W+\d{3}-\d/im);
    return (c ? `CUR: ${{ LA: 'LAK', TH: 'THB', US: 'USD' }[c[1].toUpperCase()]}\n` : '') + again;
  } finally { URL.revokeObjectURL(url); }
}
export async function readPdf(blob) {
  const pdf = await import('./lib/pdf.min.js');
  pdf.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
  const doc = await pdf.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false }).promise;
  let out = '';
  for (let n = 1; n <= Math.min(doc.numPages, 20); n++) {
    const page = await doc.getPage(n), rows = {};
    for (const it of (await page.getTextContent()).items) { if (!it.str?.trim()) continue; const y = Math.round(it.transform[5] / 4); (rows[y] ||= []).push([it.transform[4], it.str]); }
    const text = Object.keys(rows).sort((a, b) => b - a).map(y => rows[y].sort((a, b) => a[0] - b[0]).map(z => z[1]).join(' ')).join('\n');
    if (text.length > 40) { out += text + '\n'; continue; }
    const v = page.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
    out += (await (await ready()).recognize(prepare(c, c.width, c.height))).data.text + '\n';
  }
  return out;
}

/* ---------- ແປຂໍ້ຄວາມ ---------- */
const clean = t => t.replace(/\r/g, '').replace(/(\d)\s*,\s*(?=\d{3}(?!\d))/g, '$1,').replace(/[–—−]/g, '-')
  .replace(/([່-໋]?)ໍ([່-໋]?)າ/g, '$1$2ຳ').replace(/ຫນ/g, 'ໜ').replace(/ຫມ/g, 'ໝ');
const num = s => +s.replace(/,/g, '').replace(/\.\d\d$/, '');
const amt = s => /\.\d\d$/.test(s) ? +s.replace(/,/g, '') : num(s);
const D = /(\d{2})\/(\d{2})\/(20\d{2})/, T = /\b([01]\d|2[0-3]):([0-5]\d):([0-5]\d)\b/;
const isoOf = m => m && +m[2] <= 12 && +m[1] <= 31 ? `${m[3]}-${m[2]}-${m[1]}` : '';
const SIGNED = /([+-])\s?(\d{1,3}(?:,\d{3})+(?:\.\d\d)?|\d{1,3}\.\d\d|\d{1,3}(?=\s*(?:LAK|THB|USD)))\s*(LAK|THB|USD)?/;

export function parseSlip(text) {
  const t = clean(text), lines = t.split('\n').map(s => s.trim()).filter(Boolean);
  return history(t, lines) || bill(t, lines) || list(lines) || single(t, lines) || [];
}
// ໃບບິນຫວຍ: ລວມ − ສ່ວນຫຼຸດ − ຄູປອງ = ຈ່າຍຈິງ
function bill(t, lines) {
  const known = /ANOU?SI|LAOLOTT|ສ່ຽງໂຊກ|ສ່ວນຫຼຸດ/i.test(t), draw = (t.match(/ງວດ\D{0,3}(\d{5})\b/) || [])[1];
  if (!known && !draw) return null;
  if (lines.some(l => SIGNED.test(l) && /LAK/.test(l))) return null;
  const n = lines.map(l => (l.match(/\d{1,3}(?:,\d{3})+/g) || [])).filter(a => a.length === 1).map(a => num(a[0]));
  let lot = null;
  for (let i = 0; i + 3 < n.length && !lot; i++) if (n[i] - n[i + 1] - n[i + 2] === n[i + 3] && n[i + 1] < n[i] / 2) lot = { full: n[i], disc: n[i + 1], coupon: n[i + 2], paid: n[i + 3] };
  for (let i = 0; i + 2 < n.length && !lot; i++) if (n[i] - n[i + 1] === n[i + 2] && n[i + 1] < n[i] * .45) lot = { full: n[i], disc: n[i + 1], coupon: 0, paid: n[i + 2] };
  const it = { kind: 'bill', date: isoOf(t.match(D)), time: (t.match(T) || [''])[0], cur: 'LAK', dir: 'out', name: 'ຫວຍພັດທະນາ', note: 'ຂາຍຫວຍ' + (draw ? ` ງວດ ${draw}` : '') };
  if (lot) { it.lot = { ...lot, draw, est: false }; it.raw = lot.paid; }
  else { const full = Math.max(0, ...n), paid = n.at(-1) || 0; it.lot = { full, disc: Math.max(0, full - paid), coupon: 0, paid, draw, est: false }; it.raw = paid; it.warn = 'ຕົວເລກໃນບິນບວກລົບບໍ່ຕົງ, ກວດກ່ອນບັນທຶກ'; }
  return [it];
}
// ໜ້າ "ການເຄື່ອນໄຫວບັນຊີ" JDB: ຊື່ລາຍການ / ວັນທີ ເວລາ / ຈຳນວນ. ເງິນເຂົ້າບໍ່ມີເຄື່ອງໝາຍ +
const WHOLE = /^([+-]?)\s?(\d{1,3}(?:,\d{3})*\.\d\d)\D{0,3}$/, STAMP = /^\W{0,3}\d{2}\/\d{2}\/20\d{2}\s+\d{2}:\d{2}:\d{2}\W{0,3}$/;
const JT = [[/SALARY/, 'ເງິນເດືອນ'], [/FEE.*ATM/, 'ຄ່າທຳນຽມ ATM'], [/FEE/, 'ຄ່າທຳນຽມໂອນ'], [/WITHDRAW/, 'ຖອນເງິນ ATM'], [/INCENTIVE/, 'ເງິນຄືນ QR'], [/INCOMING QR/, 'ໄດ້ຮັບເງິນ QR'], [/(OUTGOING|MOBILE) QR/, 'ຈ່າຍ QR'], [/LFX/, 'ໂອນ LFX']];
function history(t, lines) {
  if (!lines.some((l, i) => STAMP.test(l) && WHOLE.test(lines[i + 1] || ''))) return null;
  const cur = (t.match(/\d\.\d\d\s*(LAK|THB|USD)\b/) || [])[1], out = [];
  lines.forEach((l, i) => {
    const m = l.match(WHOLE); if (!m) return;
    const st = STAMP.test(lines[i - 1] || '') ? lines[i - 1] : '', up = st ? lines[i - 2] || '' : '', title = /[A-Z]{3}/.test(up) && !/\d\.\d\d/.test(up) ? up : '', T1 = title.toUpperCase().replace(/_/g, ' ');
    const it = { kind: 'list', app: 'jdb', date: isoOf(st.match(D)), time: (st.match(T) || [''])[0], cur: cur || 'LAK', dir: m[1] === '-' ? 'out' : 'in', raw: whole(amt(m[2]), cur || 'LAK'), title, name: '', note: (JT.find(([r]) => r.test(T1)) || [, title])[1] };
    if (!it.date || !title) it.cut = true;
    if (/\bFEE\b/.test(T1) && it.dir === 'out') it.fee = true;
    // ຊື່ລາຍການຂັດກັບເຄື່ອງໝາຍ = OCR ອາດເຮັດ − ຕົກ
    if (it.dir === 'in' ? /OUTGOING|WITHDRAW|\bFEE\b|(MOBILE) QR/.test(T1) : /INCOMING|SALARY|INCENTIVE/.test(T1)) { it.dir = ''; it.warn = 'ອ່ານບໍ່ແນ່ວ່າເງິນເຂົ້າ ຫຼື ອອກ, ເລືອກເອງ'; }
    if (!cur) it.warn ||= NOCUR;
    if (st && !it.date) it.warn ||= 'ອ່ານວັນທີບໍ່ອອກ';
    out.push(it);
  });
  return out;
}
const NOCUR = 'ບໍ່ເຫັນສະກຸນເງິນ, ໃຊ້ກີບໄວ້ກ່ອນ', whole = (v, cur) => cur === 'LAK' ? Math.floor(v) : v;   // ທະນາຄານຕັດເສດກີບອອກໃນໜ້າຂໍ້ຄວາມ
const BT = [[/ຄ່າທຳນຽມ/, 'ຄ່າທຳນຽມໂອນ'], [/ຄ່າບໍລິການ/, 'ຄ່າບໍລິການບັດ'], [/ຍົກເລີກ/, 'ຍົກເລີກຖອນເງິນ ATM'], [/ເອທີເ|ຈາກຕູ້/, 'ຖອນເງິນ ATM'], [/ໂທລະສັບ/, 'ຈ່າຍຄ່າໂທລະສັບ'], [/ຊຳລະເງິນ/, 'ຊຳລະເງິນ'], [/ໄດ້ຮັບເງິນໂອນ/, 'ໄດ້ຮັບເງິນໂອນ'], [/ໄດ້ຮັບເງິນ/, 'ໄດ້ຮັບເງິນ'], [/ໂອນເງິນ/, 'ໂອນເງິນ'], [/OnePa/, 'OnePay']];
const REF = /^(?=.*[A-Z])[A-Z0-9|]{11,18}$/;                 // "payment for", "QR", "charge" ບໍ່ແມ່ນເລກອ້າງອີງ
const label = (l, re) => { const m = l.match(re); return m ? l.slice(m.index + m[0].length).replace(/^\s*:?\s*/, '') : null; };
// BCEL ໜ້າ "ຂໍ້ຄວາມ" (ວັນທີເປັນຫົວກຸ່ມ, ມີ LAK) ແລະ ໜ້າ "ການເຄື່ອນໄຫວ" (ວັນທີ ເວລາ ຢູ່ທ້າຍ, ບໍ່ມີ LAK)
function list(lines) {
  if (!lines.some(l => SIGNED.test(l))) return null;
  const page = (lines.join('\n').match(/^CUR: (\w{3})$/m) || [])[1], out = []; let date = '', cur = null, prev = '', odd = false;
  for (const l of lines) {
    const d = l.match(D), tm = l.match(T), s = l.match(SIGNED);
    if (d && !tm && !s && !/ລາຍລະອຽດ/.test(l) && !/:\s*\S/.test(l) && l.replace(D, '').trim().length <= 16) { date = isoOf(d); cur = null; prev = ''; odd = false; continue; }
    if (s) { const h = l.slice(0, s.index), c = s[3] || page; cur = { kind: 'list', date, time: '', cur: c || 'LAK', dir: s[1] === '+' ? 'in' : 'out', raw: whole(amt(s[2]), c || 'LAK'), title: (BT.find(([r]) => r.test(h)) || [, /[ກ-ໝ]{3}/.test(h) ? h.replace(/^\W{0,3}\S{1,2}\s+/, '').trim() : ''])[1], name: '', note: '', cut: true, ...(!c && { warn: NOCUR }) }; out.push(cur); continue; }
    if (!cur) continue;
    if (tm && l.replace(D, '').replace(T, '').trim().length <= 5) {
      cur.time = tm[0]; delete cur.cut;
      if (d) cur.date = isoOf(d); else { odd ||= !!prev && cur.time > prev; prev = cur.time; if (odd) cur.warn ||= 'ວັນທີອາດບໍ່ຖືກ, ກວດກ່ອນ'; }   // ລາຍການລຽງຈາກໃໝ່ໄປເກົ່າ: ເວລາເພີ່ມຂຶ້ນ = ຫົວວັນທີອ່ານຕົກ
      cur = null; continue;
    }
    let v;
    if (/\d{4,}-\d{5}\b/.test(l) && !/^Account/i.test(l) && !/x{3}/i.test(l)) cur.draw = l.match(/\d{4,}-(\d{5})\b/)[1];
    else if ((v = label(l, /ອີງຮ້ານ(ຄ້າ)?/)) !== null) { if (REF.test(v)) cur.ref ||= v; }
    else if ((v = label(l, /^ຮ້ານ(?=\s*:|\s)/)) !== null) cur.name ||= v;
    else if ((v = label(l, /ຈາກບັນຊີ|ຫາບັນຊີ|ໄປບັນຊີ/)) !== null) { const m = v.match(/^(.*?)(?:^|\s*-\s*)(\d[\dx]*(?:-.*|x[\dx]*))$/i); cur.name = (m ? m[1] : v).replace(/\s+(MRS?|MS)\.?$/i, ''); const a = m?.[2].replace(/[\s.…]+$/, ''); if (a && /^[\dx-]+$/i.test(a)) cur.acct = a; }
    else if ((v = label(l, /^ລາຍລະອຽດ/)) !== null) { if (v.length > 2) cur.memo = v; }
    else if ((v = label(l, /^ທະນາຄານ/)) !== null) cur.bank = v === 'DB' ? 'JDB' : v;
    else if (/ໂທລະສັບ/.test(cur.title) && (v = l.match(/\b(20\d{8}|30\d{7})\b/))) cur.memo = v[1];
    else if (/^:\s*[A-Z]{3}/.test(l)) cur.memo = l.slice(1).trim();
    else if ((v = l.match(/^LMPS[A-Z ]+/))) cur.memo = v[0].trim();
    else if ((v = l.match(/(?:ອ້າງອິງ|:)\s*([A-Z0-9|]+)$/)) && REF.test(v[1])) cur.ref ||= v[1];
  }
  for (const it of out) {
    if (/^ຄ່າ(ທຳນຽມ|ບໍລິການ)/.test(it.title) && it.dir === 'out') { it.fee = true; it.name = ''; }   // ແຖວ "ຮ້ານ" ຂອງຄ່າທຳນຽມແມ່ນວັນທີ, ບໍ່ແມ່ນຊື່
    if (it.title === 'ຈ່າຍຄ່າໂທລະສັບ') it.name = it.title;
    it.note = it.name || (it.bank ? `${it.title || 'ຊຳລະເງິນ'} (${it.bank})` : it.title) || '';
    if (it.memo) it.note += `${it.note ? ' · ' : ''}${it.memo}`;
  }
  return markFees(out);
}
// ຄ່າທຳນຽມ: ເລກອ້າງອີງ ແລະ ເວລາດຽວກັນກັບລາຍການໃຫຍ່. ເອີ້ນຊ້ຳໄດ້ ເມື່ອຄູ່ຢູ່ຄົນລະຮູບ
export function markFees(out) {
  for (const it of out) if (!it.fee && it.ref && it.time && it.dir === 'out' && out.some(o => o !== it && o.ref === it.ref && o.time === it.time && o.dir === 'out' && o.raw >= it.raw * 5)) { it.fee = true; it.note = 'ຄ່າທຳນຽມໂອນ'; it.ref += '-fee'; }
  return out;
}
// ສະລິບໃບດຽວ: BCEL OnePay, JDB LMPS, ຫຼື ທົ່ວໄປ
function single(t, lines) {
  const all = [...t.matchAll(/(\d{1,3}(?:,\d{3})+(?:\.\d\d)?|\d{1,6}\.\d\d)\s*(LAK|THB|USD|ກີບ|ພແ)?/g)].filter(m => m[2] || /\.\d\d$/.test(m[1]) || !/LAK/.test(t));
  if (!all.length) return null;
  const a = all.sort((x, y) => (!!y[2] - !!x[2]) || amt(y[1]) - amt(x[1]))[0];
  const one = lines.join(' '), after = re => { const i = lines.findIndex(l => re.test(l)); return i >= 0 ? (lines[i].split(':')[1]?.trim() || lines[i + 1] || '') : ''; };
  const it = { kind: 'single', date: isoOf(t.match(D)), time: (t.match(T) || [''])[0], cur: /THB|USD/.test(a[2]) ? a[2] : 'LAK', raw: amt(a[1]), name: '', note: '', dir: '' };
  if (/INCOMING|ເງິນເຂົ້າ|ໄດ້ຮັບເງິນ/i.test(t)) it.dir = 'in'; else if (/OUTGOING|ເງິນອອກ|ຊຳລະ|OnePay/i.test(t)) it.dir = 'out';
  const memo = one.match(/PAYMENT.*?(\d{12,24})\s*[|Il\]\[]*\s*LAK\s*[|Il\]\[]+\s*([A-Z][A-Z .]{3,}?)\s*[|\]\[]/);
  if (memo) { it.acct = memo[1]; it.name = memo[2].trim(); it.app = 'jdb'; }
  else it.name = after(/^ຮ້ານ\s*:?\s*$|^ຮ້ານ\s*:/) || after(/^(ຫາບັນຊີ|ຈາກບັນຊີ|ຜູ້ຮັບ|ຊື່ບັນຊີ)/);
  it.note = it.name;
  if (!it.raw) it.warn = 'ອ່ານຈຳນວນບໍ່ອອກ, ໃສ່ເອງ';
  const d = after(/^(ລາຍລະອຽດ|ເນື້ອໃນ)/); if (d.length > 2) it.note = [it.note, d].filter(Boolean).join(' · ');
  it.ref = (t.match(/\b(BH[A-Z0-9|]{8,14})\b/) || t.match(/\b(\d{0,3}LNQ[A-Z0-9]{8,})\b/) || [])[1];
  it.draw = (t.match(/\d{4,}-(\d{5})\b/) || [])[1];
  return [it];
}
