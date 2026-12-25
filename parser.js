// ອ່ານບັນທຶກແບບ "1/9: 32.000+270.000 = 302.000 {270.000 card}" ໃຫ້ເປັນລາຍການ
const NUM = String.raw`\d{1,3}(?:[.,]\d{3,4})+(?!\d)|\d+(?:\.\d{1,2})?(?!\d)`;
const UNIT = String.raw`₭|kip|ກີບ|฿|baht|ບາດ|\$|usd|ໂດລາ`;
const AMT = `(?:${NUM})\\s*(?:${UNIT})?`;
const CARRY = /\byrt\b|\byok\s?(ma|tor)|ຍົກມາ|ຍົກໄປ/i;
const SUMMARY = /^(=|all|total|now\b|can use|for saving|use\b|saving\s*:|outcome\s+\S)/i;
const DEC = { LAK: 0, THB: 2, USD: 2 };

function readAmt(s) {
  const m = new RegExp(`^(${NUM})\\s*(${UNIT})?$`, 'i').exec(s.trim());
  if (!m) return null;
  const u = (m[2] || '').toLowerCase();
  const cur = /[$]|usd|ໂດລາ/.test(u) ? 'USD' : /฿|baht|ບາດ/.test(u) ? 'THB' : 'LAK';
  const n = /[.,]\d{3,4}/.test(m[1]) ? Number(m[1].replace(/[.,]/g, '')) : Number(m[1]);
  const amt = Math.round(n * 10 ** DEC[cur]);
  return amt > 0 ? { amt, cur } : null;
}
const tidy = s => s.replace(/^[\s=>:,*]+|[\s=>:,*]+$/g, '').replace(/\s+/g, ' ');

// ຈັບຄູ່ຄຳອະທິບາຍທີ່ມີຕົວເລກກັບລາຍການທີ່ຈຳນວນເງິນກົງກັນ
function describe(items, comment) {
  const c = tidy(comment);
  if (!c || !items.length) return;
  const add = (it, d) => { it.desc = it.desc ? `${it.desc}, ${d}` : d; };
  if (items.length === 1) return add(items[0], tidy(c.replace(/[{}*]/g, ' ').replace(/^\((.*)\)$/, '$1')));
  const parts = c.replace(/[)}]\s*[({]/g, ',').replace(/[{}()*]/g, ' ').split(/[,+]/).map(tidy).filter(Boolean);
  const rest = []; let waiting = [];
  for (const p of parts) {
    const m = new RegExp(AMT, 'i').exec(p), a = m && readAmt(m[0]);
    const hit = a && items.find(i => !i.used && i.cur === a.cur && (i.amt === a.amt || (a.amt < 1000 && i.amt === a.amt * 1000)));
    const d = tidy(p.replace(m?.[0] ?? '', ' '));
    if (!hit) { rest.push(p); continue; }
    hit.used = true;
    if (!d) { waiting.push(hit); continue; }
    [...waiting, hit].forEach(i => add(i, d)); waiting = [];
  }
  if (rest.length) add(items[0], rest.join(', '));
}

// ຄືນ { items, warnings, skipped }. opt: { year, date, acc, type }
export function parseNotes(text, opt) {
  const items = [], warnings = [], skipped = [];
  const importing = /^\s*start\s+\d+/im.test(text);
  let ctx = { acc: opt.acc, type: opt.type, head: '', lottery: false, month: 0 };
  let last = [], total = null;
  const p2 = n => String(n).padStart(2, '0');
  const mkDate = (d, m) => {
    const x = new Date(opt.year, m - 1, d);
    return x.getMonth() === m - 1 && x.getDate() === +d ? `${opt.year}-${p2(m)}-${p2(d)}` : null;
  };
  const skip = (line, why) => skipped.push({ line, why });

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[\u200b\u200e\u200f\ufeff]/g, '').replace(/\u00a0/g, ' ').trim();
    if (!line) continue;
    let m;
    if ((m = /^start\s+(\d+)/i.exec(line))) { ctx = { acc: 'BCEL', type: 'expense', head: '', lottery: false, month: +m[1] }; last = []; continue; }
    if ((m = /^#?\s*(bcel|jdb|cash|ເງິນສົດ)\s*:?$/i.exec(line))) {
      ctx.acc = /cash|ເງິນສົດ/i.test(m[1]) ? 'CASH' : m[1].toUpperCase();
      if (ctx.lottery) Object.assign(ctx, { lottery: false, type: 'expense', head: '' });
      continue;
    }
    if (/^#?\s*bcel\s+lottery\s*:?$/i.test(line)) { Object.assign(ctx, { acc: 'BCEL', type: 'income', lottery: true, head: 'Lottery', carry: false, note: '' }); continue; }
    if ((m = /^#?\s*(income|outcome|saving|ລາຍຮັບ|ລາຍຈ່າຍ|ເງິນເກັບ)\s*:?$/i.exec(line)) || (m = /^#\s*(.+)$/.exec(line))) {
      const h = m[1].trim().toLowerCase();
      const type = /^(income|ລາຍຮັບ)$/.test(h) ? 'income' : /^(saving|ເງິນເກັບ|invest|thombunsy)$/.test(h) ? 'saving' : 'expense';
      const named = !/^(income|outcome|saving|ລາຍຮັບ|ລາຍຈ່າຍ|ເງິນເກັບ)$/.test(h);
      Object.assign(ctx, { type, lottery: false, head: line, note: named ? m[1].trim() : '', carry: /^yok/i.test(h) });
      continue;
    }
    if (line[0] === '{' && last.length) { describe(last, line); continue; }
    if ((m = /^now\s*:?\s*(\d+)\/(\d+)\s+all$/i.exec(line))) { total = mkDate(m[1], m[2]); continue; }
    if (total) {
      const a = readAmt(line);
      if (a) { items.push({ ...a, type: ctx.type, acc: ctx.acc, date: total, desc: 'ຍອດລວມເຖິງວັນນີ້', lottery: false }); total = null; continue; }
      total = null;
    }
    if (line.includes('❎')) { skip(line, 'ມີເຄື່ອງໝາຍ ❎'); continue; }
    if (SUMMARY.test(line)) { skip(line, 'ແຖວສະຫຼຸບ'); continue; }
    if (CARRY.test(line) || ctx.carry) { skip(line, 'ຍອດຍົກ'); continue; }

    let date, body, undated = false;
    if ((m = /^(\d{1,2})\/(\d{1,2})\s*:\s*(.*)$/.exec(line))) {
      date = mkDate(m[1], m[2]); body = m[3];
      if (!body) continue;
      if (!date) { skip(line, 'ວັນທີບໍ່ຖືກ'); continue; }
      if (/^all\b/i.test(body)) { skip(line, 'ແຖວສະຫຼຸບ'); continue; }
    } else if (!importing) { date = opt.date; body = line; }
    else if (ctx.head && ctx.month && !/^salary/i.test(line) && (m = /^([^:\d]+\d*)\s*:\s*(\d.*)$/.exec(line))) {
      const end = new Date(opt.year, ctx.month, 0);
      date = `${opt.year}-${p2(ctx.month)}-${p2(end.getDate())}`;
      if (date > opt.date) date = opt.date;
      body = `${m[2]} ${m[1].trim()}`; undated = true;
    } else { skip(line, 'ບໍ່ມີວັນທີ'); continue; }

    const made = [], push = s => { const a = readAmt(s); if (a) made.push({ ...a, type: ctx.type, acc: ctx.acc, date, desc: '', lottery: ctx.lottery }); };
    let rest, sumM;
    if ((m = new RegExp(`^${AMT}(?:\\s*\\+\\s*${AMT})*`, 'i').exec(body))) {
      m[0].split('+').forEach(push);
      rest = body.slice(m[0].length);
      if ((sumM = new RegExp(`^\\s*=\\s*(${AMT})((?:\\s*-\\s*${AMT})?\\s*=\\s*(${AMT}))?`, 'i').exec(rest))) {
        rest = rest.slice(sumM[0].length);
        const said = readAmt(sumM[3] || sumM[1]), got = made.reduce((s, x) => s + x.amt, 0);
        if (said && said.amt !== got) warnings.push({ line, said: said.amt, got, cur: made[0]?.cur || 'LAK' });
      }
      // "4.000฿ xxx, 2.000.000 yyy" = ສອງລາຍການ
      if (made.length === 1 && !/[({]/.test(rest)) {
        const seg = rest.split(','), more = seg.slice(1).map(s => new RegExp(`^\\s*(${AMT})\\s+(.+)$`, 'i').exec(s));
        if (more.length && more.every(Boolean)) {
          made[0].desc = tidy(seg[0]); rest = '';
          more.forEach(x => { push(x[1]); made.at(-1).desc = tidy(x[2]); });
        }
      }
    } else if ((m = new RegExp(AMT, 'i').exec(body)) && !/^[^\d]*-\d/.test(body)) {
      push(m[0]); rest = tidy(body.replace(m[0], ' ').replace(/[()=]/g, ' '));
    }
    if (!made.length) { skip(line, 'ອ່ານຈຳນວນເງິນບໍ່ໄດ້'); continue; }
    // "355.000(whay 600.000)": ຍອດໃນວົງເລັບໃຫຍ່ກວ່າ ແປວ່າເປັນອີກລາຍການໜຶ່ງ ບໍ່ແມ່ນສ່ວນໜຶ່ງຂອງຍອດ
    if (made.length === 1 && (m = /\(([^()]*)\)/.exec(rest))) {
      const n = new RegExp(AMT, 'i').exec(m[1]), a = n && readAmt(n[0]);
      if (a && a.cur === made[0].cur && a.amt > made[0].amt) {
        const d = tidy(m[1].replace(n[0], ' ') + ' ' + rest.replace(m[0], ' '));
        push(n[0]); made[1].desc = d; rest = '';
      }
    }
    describe(made, rest);
    for (const x of made) {
      delete x.used;
      if (ctx.note) x.desc = x.desc ? `${ctx.note}: ${x.desc}` : ctx.note;
      if (undated) x.undated = true;
    }
    items.push(...made); last = made;
  }
  items.forEach(x => delete x.used);
  return { items, warnings, skipped };
}
