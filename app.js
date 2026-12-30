// app.js — ໜ້າຈໍ ແລະ ການໃຊ້ງານ
import { S, open, put, putMany, writeAll, remove, setMeta, get, nameOf, uid, hashPin, exportBackup, readBackup, restore, wipe } from './db.js';
import { CUR, rateText, rateOf, applyRate, parseRate, fxPair, evalExpr, parseNum, fmt, money, editable, today, dmy, addDays, addMonths, monthEnd, dueDay, monthName, dayName, toDate } from './parser.js';
import { ACTIONS, matchRule, rateOn, fromPaid, fromFull, lotRules, findDup, cutDup, pairBatch, sameSale, fxSides, similar } from './rules.js';
import { slipPlan } from './review.js';
import { KIND, MODE, WAYS, modeOf, rest, settled, status, openList, settle, unsettle, dropCarry, ownerOf, settledIn } from './carry.js';
import { pick, totals, byCat, lotterySum, curUsed, live, savedAt, fxRows, places, savings, spendable, toExcel, toPdf, share } from './report.js';
import { goalAt, setGoal, limitAt, setLimit } from './goals.js';
import { fixName, nameFrom, suggest, study, NEED } from './learn.js';
import { faceOk, faceAdd, faceCheck } from './face.js';
import { readImage, readPdf, parseSlip, markFees, ready } from './slip.js';

const VERSION = '2.8';
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const I = Object.fromEntries(Object.entries({
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', book: 'M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM9 9h6M9 13h6', slip: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', lot: 'M4 8h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4zM14 8v10',
  carry: 'M4 9h13l-4-4M20 15H7l4 4', save: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8zM12 11.9v.2', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', x: 'M6 6l12 12M18 6L6 18', l: 'M15 5l-7 7 7 7', r: 'M9 5l7 7-7 7', bs: 'M9 6h11v12H9l-6-6zM12 10l4 4M16 10l-4 4', se: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4.5 4.5', fi: 'M4 6h16M7 12h10M10 18h4', dn: 'M6 9l6 6 6-6', dl: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  fp: 'M18.9 7a8 8 0 011.1 5v1a6 6 0 00.8 3M8 11a4 4 0 018 0v1a10 10 0 002 6M12 11v2a14 14 0 002.5 8M8 15a18 18 0 001.8 6M4.9 19a22 22 0 01-.9-7v-1a8 8 0 0112-6.95'
}).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`]));
const V = { tab: 'home', mode: 'month', d: today(), from: '', to: '', k: 'out', f: {}, all: false, lm: today().slice(0, 7) };

/* ---------- ພື້ນຖານ UI ---------- */
const sheets = [];
let guard = false;                                          // ປຸ່ມ/ທ່າປັດກັບຄືນ ປິດໜ້າຕ່າງກ່ອນອອກຈາກແອັບ
addEventListener('popstate', () => { guard = false; if (sheets.length) { sheets.at(-1).close(); if (sheets.length) { guard = true; history.pushState({ g: 1 }, ''); } } else if (V.tab !== 'home' && !V.locked) { V.tab = 'home'; draw(); } });
let toastT;
function toast(msg, btn, fn) {
  $('#toast').innerHTML = `<div><span>${esc(msg)}</span>${btn ? `<button>${esc(btn)}</button>` : ''}</div>`;
  if (btn) $('#toast button').onclick = () => { $('#toast').innerHTML = ''; fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').innerHTML = ''; }, btn ? 7000 : 3500);
}
const fail = e => { console.error(e); toast(e?.message || 'ມີບາງຢ່າງຜິດພາດ, ລອງໃໝ່'); };
function sheet(title, view, on = {}) {
  const el = document.createElement('div'); el.className = 'back' + (on.bare ? ' entry' : '');
  el.innerHTML = `<div class="sheet stack" role="dialog" aria-modal="true" aria-label="${esc(title)}"></div>`;
  const s = { el, on, box: el.firstChild, draw() { const f = document.activeElement, fk = s.box.contains(f) && f.dataset?.m && f.matches('input:not([type=checkbox]):not([type=date]),textarea') ? { ...f.dataset, p: f.selectionStart } : null; const y = s.box.scrollTop, xs = [...s.box.querySelectorAll('[data-keep]')].map(k => [k.dataset.keep, k.scrollLeft]); s.box.innerHTML = `<div class="grab" data-grab></div>` + (on.bare ? '' : `<div class="hd"><h1>${esc(title)}</h1><button class="ic" data-a="close" aria-label="ປິດ">${I.x}</button></div>`) + view(); s.box.scrollTop = y; xs.forEach(([k, x]) => { const r = s.box.querySelector(`[data-keep=${k}]`); if (r) r.scrollLeft = x; }); if (fk) { const n = [...s.box.querySelectorAll('[data-m]')].find(e => e.dataset.m === fk.m && e.dataset.k === fk.k && e.dataset.i === fk.i); if (n) { n.focus({ preventScroll: true }); n.setSelectionRange(fk.p, fk.p); } } }, close() { el.remove(); sheets.splice(sheets.indexOf(s), 1); on.closed?.(); draw(); } };
  sheets.push(s); $('#sheets').append(el); s.draw(); if (!guard) { guard = true; history.pushState({ g: 1 }, ''); }
  el.addEventListener('click', e => { if (e.target === el && !on.keep) s.close(); });
  return s;
}
const ask = (title, msg, yes, bad) => new Promise(ok => { const s = sheet(title, () => `<p>${esc(msg)}</p><button class="btn ${bad ? 'out' : ''}" data-a="yes">${esc(yes)}</button><button class="btn txt" data-a="close">ຍົກເລີກ</button>`, { yes: () => { ok(true); s.close(); }, closed: () => ok(false) }); });
const askText = (title, lab, { type = 'text', val = '', yes = 'ບັນທຶກ', hint = '' } = {}) => new Promise(ok => {
  const s = sheet(title, () => `<label class="f"><span>${esc(lab)}</span><input id="ask" type="${type}" value="${esc(val)}" autocomplete="off"></label>${hint ? `<p class="mut sm">${esc(hint)}</p>` : ''}<button class="btn" data-a="yes">${esc(yes)}</button>`,
    { yes: () => { ok($('#ask').value.trim()); s.close(); }, closed: () => ok(null) }); $('#ask').focus();
});
async function run(fn, a, el, ev) { try { await fn(a, el, ev); } catch (e) { fail(e); } }
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const top = sheets.at(-1), a = el.dataset.a;
  if (a === 'close') return top?.close();
  const fn = (top && top.box.contains(el) && top.on[a]) || G[a]; if (fn) run(fn, el.dataset, el, e);
});
for (const ev of ['input', 'change']) document.addEventListener(ev, e => {
  const el = e.target.closest('[data-m]'); if (!el) return;
  const lazy = el.matches('select,[type=checkbox],[type=date],[type=file]'); if ((ev === 'change') !== lazy) return;
  const top = sheets.at(-1), fn = (top && top.box.contains(el) && top.on.set) || G.set;
  run(() => fn(el.dataset.m, el.type === 'checkbox' ? el.checked : el.value, el));
});
const opts = (list, v) => list.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
const cats = (kind, v) => S.cat.filter(c => c.kind === kind && (!c.off || c.id === v)).map(c => [c.id, c.name]);
const accs = save => S.acc.filter(a => !a.off && (save === undefined || !!a.save === save)).map(a => [a.id, a.name]);
const field = (lab, html) => `<label class="f"><span>${lab}</span>${html}</label>`;
const sel = (m, list, v, cls = '') => `<select data-m="${m}" class="${cls}">${opts(list, v)}</select>`;
const inp = (m, v, at = '') => `<input data-m="${m}" value="${esc(v)}" ${at}>`;
const seg = (a, list, v) => `<div class="seg">${list.map(([k, n]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${k === v}">${n}</button>`).join('')}</div>`;
const curName = [['LAK', '₭ ກີບ'], ['THB', '฿ ບາດ'], ['USD', '$ ໂດລາ']];

/* ---------- ແຖວລາຍການ ---------- */
const sign = t => t.type === 'in' ? ['+', 'cin'] : t.type === 'out' ? ['−', 'cout'] : t.type === 'pass' ? [t.dir === 'out' ? '−' : '+', 'cpass'] : ['', ''];
const fxTo = t => `+${money(t.toAmount, t.toCur)}`, titleOf = t => t.note || (t.type === 'fx' ? 'ແລກເງິນ' : nameOf('cat', t.cat));
function rowTx(t, date) {
  const [s, c] = sign(t), cat = t.type === 'save' ? `${t.back ? 'ຖອນຈາກ' : 'ອອມໃສ່'} ${nameOf('acc', t.to)}` : t.type === 'pass' ? (t.kind === 'prize' ? 'ເງິນລາງວັນ' : 'ລູກຄ້າຈ່າຍຄ່າຫວຍ') : t.type === 'skip' ? 'ບໍ່ບັນທຶກ' : t.type === 'fx' ? 'ແລກເງິນ' : nameOf('cat', t.cat);
  return `<button class="row" data-a="tx" data-id="${t.id}"><span class="g"><b class="t">${esc(t.note || cat)}</b><span class="t sm mut">${t.chk ? '<span class="tag w">ກວດ</span> ' : ''}${t.lot?.est ? '<span class="tag w">ປະເມີນ</span> ' : ''}${t.type === 'fx' ? '<span class="tag">ແລກເງິນ</span> ' : esc(cat) + ' · '}${date === true ? dmy(t.date).slice(0, 5) : t.carry ? 'ຈາກຍອດຍົກ' : esc(nameOf('acc', t.acc)) + (t.type === 'fx' ? ' → ' + esc(nameOf('acc', t.toAcc)) : '')}${t.time ? ' · ' + t.time.slice(0, 5) : ''}</span></span>${t.type === 'fx' ? `<b class="n r">−${money(t.amount, t.cur)}<br>${fxTo(t)}</b>` : `<b class="n ${c}">${s}${money(t.amount, t.cur)}</b>`}</button>`;
}
function days(list, max = 1e9, sums = true) {
  let h = '', d = '', n = 0;
  for (const t of list) {
    if (n++ >= max) break;
    if (t.date !== d) { if (d) h += '</div>'; d = t.date; const L = list.filter(x => x.date === d), by = {}; L.forEach(x => { by[x.cur] = (by[x.cur] || 0) + x.amount; }); h += `<div class="day"><span>${dayName(d)}</span><span class="n">${!sums ? '' : Object.entries(by).map(([c, v]) => money(v, c)).join(' · ')}</span></div><div class="list">`; }
    h += rowTx(t);
  }
  return h ? h + '</div>' : '';
}

/* ---------- ໜ້າຫຼັກ ---------- */
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function home() {
  const t0 = today(), ym = t0.slice(0, 7), a = ym + '-01', z = monthEnd(ym), m = totals(a, z), d = totals(t0, t0);
  const other = curUsed().filter(c => c !== 'LAK').map(c => [c, totals(a, z, c)]).filter(([, s]) => s.in || s.out || s.save || s.plus || s.minus || s.fxIn || s.fxOut);
  const lines = [['ອອມ', m.save, '', '−'], ['ຍົກຕໍ່ທີ່ຕັດ', m.plus, 'cin', '+'], ['ຍົກຫັກຕໍ່ທີ່ຕັດ', m.minus, 'cout', '−'], ['ແລກເຂົ້າ', m.fxIn, 'cin', '+'], ['ແລກອອກ', m.fxOut, 'cout', '−']].filter(l => l[1]);
  const due = S.rec.filter(r => r.last !== ym && dueDay(r.day, ym) <= +t0.slice(8)), open = openList(['minus', 'plus']), chk = live().filter(t => t.chk).length;
  const age = S.meta.backup ? Math.floor((Date.now() - S.meta.backup) / 864e5) : null, L = live().filter(t => t.type !== 'skip'), todayTx = L.filter(t => t.date === t0).sort((x, y) => (y.at || 0) - (x.at || 0));
  let bud = '';
  const vc = viewCur(), goal = goalAt(S.meta.goals, vc, 'm', ym);
  if (goal) { const vt = totals(a, z, vc), sv = vt.save + vt.saveC, ok = sv >= goal, p = Math.max(0, Math.min(100, sv / goal * 100));
    bud += `<button class="card bud" data-a="tab" data-v="save"><span class="ln"><span>${ok ? 'ອອມຮອດເປົ້າແລ້ວ' : 'ອອມແລ້ວ'} <b class="n">${money(sv, vc)}</b></span><span class="mut sm n">ເປົ້າ ${money(goal, vc)}</span></span><span class="bar" style="color:var(--in)"><i style="width:${p}%"></i></span></button>`; }
  const tile = (k, n, v, dv, c) => `<button class="tile ${c}" data-a="go" data-v="${k}"><span>${n}</span><b class="n">${fmt(v)}</b><small class="n">ມື້ນີ້ ${fmt(dv)}</small></button>`;
  const alerts = [open.length && ['tab', 'carry', 'ຍອດຍົກຍັງບໍ່ໄດ້ຕັດ', open.length === 1 ? money(rest(open[0]), open[0].cur) : open.length + ' ລາຍການ'], chk && ['listOf', 'chk', 'ລາຍການຕ້ອງກວດ', chk],
    L.length > 4 && (age === null || age >= 7) && ['backup', '', age === null ? 'ຍັງບໍ່ເຄີຍ backup' : `ບໍ່ໄດ້ backup ${age} ວັນ`, I.r]].filter(Boolean);
  return `<div class="top"><h1>${monthName(ym)}</h1><button class="ic" data-a="settings" aria-label="ຕັ້ງຄ່າ">${I.gear}</button></div>
  <section class="eq hero"><span class="mut">${m.left < 0 ? 'ຂາດ' : 'ຍັງເຫຼືອ'}</span><div class="big n ${m.left < 0 ? 'cout' : ''}">${fmt(m.left)}</div></section>
  <div class="stack">${curSeg()}${spendCard()}<div class="two">${tile('in', 'ຮັບ', m.in, d.in, 'cin')}${tile('out', 'ຈ່າຍ', m.out, d.out, 'cout')}</div>
  ${lines.length || other.length ? `<dl class="mini">${lines.map(([n, v, c, s]) => `<div><dt>${n}</dt><dd class="n ${c}">${s}${fmt(v)}</dd></div>`).join('')}${other.map(([c, s]) => `<div><dt>${CUR[c]}</dt><dd class="n">${money(s.left, c)}</dd></div>`).join('')}</dl>` : ''}
  ${!standalone() && /iPhone|iPad|Android/.test(navigator.userAgent) ? `<p class="card warn sm">ຕິດຕັ້ງກ່ອນຈົດ: ກົດ${/Android/.test(navigator.userAgent) ? 'ເມນູ ⋮' : 'ປຸ່ມແຊຣ໌'} → "Add to Home Screen". ຂໍ້ມູນທີ່ຈົດໃນ browser ຈະບໍ່ໄປນຳແອັບ.</p>` : ''}
  ${due.map(r => `<div class="card"><div class="ln"><b>${esc(r.name)}</b><b class="n">${money(r.amount, r.cur)}</b></div><div class="two" style="margin-top:8px"><button class="btn sec" data-a="recDo" data-id="${r.id}">ບັນທຶກ</button><button class="btn txt" data-a="recSkip" data-id="${r.id}">ຂ້າມເດືອນນີ້</button></div></div>`).join('')}
  ${bud}</div>
  ${todayTx.length ? `<h2>ມື້ນີ້</h2><div class="list">${todayTx.map(t => rowTx(t)).join('')}</div>` : ''}
  ${alerts.length ? `<div class="list" style="margin-top:16px">${alerts.map(([a, v, n, x]) => `<button class="row" data-a="${a}" data-v="${v}"><span class="g">${n}</span><b class="n cpass">${x}</b></button>`).join('')}</div>` : ''}
  ${!todayTx.length && L.length ? (() => { const r = pick('out', '0000', t0).concat(pick('in', '0000', t0)).sort((x, y) => y.date.localeCompare(x.date) || (y.at || 0) - (x.at || 0)).slice(0, 5); return `<h2>ຫຼ້າສຸດ</h2><div class="list">${r.map(t => rowTx(t, true)).join('')}</div>`; })() : ''}
  ${!live().length ? `<p class="mut">ຍັງບໍ່ມີລາຍການ. ກົດປຸ່ມທາງລຸ່ມເພື່ອເລີ່ມຈົດ.</p><button class="btn sec" data-a="restore">ນຳເຂົ້າຂໍ້ມູນ ຫຼື backup</button>` : ''}`;
}

/* ---------- ກວດຄືນ ---------- */
function range() {
  const d = V.d, ym = d.slice(0, 7);
  if (V.mode === 'day') return [d, d, dayName(d)];
  if (V.mode === 'week') { const a = addDays(d, -((toDate(d).getDay() + 6) % 7)); return [a, addDays(a, 6), `${dmy(a).slice(0, 5)} – ${dmy(addDays(a, 6))}`]; }
  if (V.mode === 'month') return [ym + '-01', monthEnd(ym), monthName(ym)];
  if (V.mode === 'year') return [d.slice(0, 4) + '-01-01', d.slice(0, 4) + '-12-31', 'ປີ ' + d.slice(0, 4)];
  return [V.from || ym + '-01', V.to || today(), ''];
}
const MODES = [['day', 'ມື້'], ['week', 'ອາທິດ'], ['month', 'ເດືອນ'], ['year', 'ປີ'], ['custom', 'ກຳນົດເອງ']];
function review() {
  const [a, z, lab] = range(), on = V.f.acc || (V.f.cur && V.f.cur !== 'LAK');
  return `<div class="stick"><div class="top"><button class="pick" data-a="period"><h1>${lab || `${dmy(a).slice(0, 5)} – ${dmy(z).slice(0, 5)}`}</h1>${I.dn}</button><span style="display:flex">${V.mode !== 'custom' ? `<button class="ic" data-a="move" data-v="-1" aria-label="ກ່ອນໜ້າ">${I.l}</button><button class="ic" data-a="move" data-v="1" aria-label="ຕໍ່ໄປ">${I.r}</button>` : ''}<button class="ic" data-a="export" aria-label="ສົ່ງອອກ">${I.dl}</button></span></div>
  ${seg('side', [['in', 'ລາຍຮັບ'], ['out', 'ລາຍຈ່າຍ'], ['sum', 'ສະຫຼຸບ']], V.k)}</div>
  ${V.k !== 'sum' ? `<div class="find"><input data-m="f.q" value="${esc(V.f.q || '')}" type="search" enterkeyhint="search" placeholder="ຄົ້ນຫາ" aria-label="ຄົ້ນຫາ"><button class="ic ${on ? 'on' : ''}" data-a="filter" aria-label="ຕົວກອງ">${I.fi}</button></div>` : ''}<div id="rep">${V.k === 'sum' ? summary(a, z) : side(a, z)}</div>`;
}
function period() {
  const [a, z] = range(); if (V.mode !== 'custom') { V.from = a; V.to = z; }
  const s = sheet('ຊ່ວງເວລາ', () => `<div class="chips">${MODES.map(([k, n]) => `<button class="chip" data-a="m" data-v="${k}" aria-pressed="${V.mode === k}">${n}</button>`).join('')}</div>${V.mode === 'custom' ? `<div class="two">${field('ຈາກ', inp('from', V.from, 'type="date"'))}${field('ຫາ', inp('to', V.to, 'type="date"'))}</div>` : field('ໄປຫາວັນທີ', inp('d', V.d, 'type="date"'))}<button class="btn" data-a="close">ເບິ່ງ</button>`, { m(d) { V.mode = d.v; V.f.cat = ''; if (d.v === 'custom') s.draw(); else s.close(); }, set(k, v) { if (v) V[k] = v; } });
}
function filter() {
  const s = sheet('ຕົວກອງ', () => `${field('ສະກຸນເງິນ', sel('cur', curName, V.f.cur || 'LAK'))}${field('ບັນຊີ', sel('acc', [['', 'ທຸກບັນຊີ'], ...accs()], V.f.acc || ''))}<button class="btn" data-a="close">ເບິ່ງ</button><button class="btn txt" data-a="clr">ລ້າງຕົວກອງ</button>`, { set(k, v) { V.f[k] = v; V.f.cat = ''; }, clr() { V.f = {}; s.close(); } });
}
function side(a, z) {
  const f = V.f, cur = f.cur || 'LAK', base = pick(V.k, a, z, { cur, acc: f.acc, q: f.q }), list = f.cat ? base.filter(t => t.cat === f.cat) : base, sum = list.reduce((s, t) => s + t.amount, 0), c = V.k === 'in' ? 'cin' : 'cout';
  const fx = f.cat || f.q ? [] : fxRows(V.k, a, z, { cur, acc: f.acc }), fxS = fx.reduce((n, t) => n + t.amount, 0);   // ແລກເງິນ: ແຍກກ່ອນ ແລ້ວຈຶ່ງລວມ
  const end = z > today() ? today() : z, nd = Math.max(1, Math.round((toDate(end) - toDate(a)) / 864e5) + 1), by = {}; list.forEach(t => { by[t.date] = (by[t.date] || 0) + t.amount; });
  const top = Object.entries(by).sort((x, y) => y[1] - x[1])[0], cs = byCat(base), car = f.acc || f.cat || f.q ? [] : settledIn(V.k === 'in' ? 'plus' : 'minus', a, z, cur), nm = V.k === 'in' ? 'ຮັບ' : 'ຈ່າຍ', k0 = 'ລາຍ' + nm, cs0 = car.reduce((n, s) => n + s.amount, 0), max = V.all ? 1e9 : 80;
  return `<div class="stack">
  <section class="eq" style="padding-bottom:0"><span class="mut">${nm}ທັງໝົດ${f.cat ? ' · ' + esc(nameOf('cat', f.cat)) : ''}</span><div class="big n ${c}">${money(sum, cur)}</div>${list.length ? `<span class="mut sm">${list.length} ລາຍການ · ສະເລ່ຍມື້ລະ <span class="n">${money(cur === 'LAK' ? Math.round(sum / nd) : sum / nd, cur)}</span>${top && V.mode !== 'day' ? ` · ຫຼາຍສຸດ ${dmy(top[0]).slice(0, 5)} (<span class="n">${money(top[1], cur)}</span>)` : ''}</span>` : ''}${car.length || fx.length ? `<dl>${[[k0, sum], ...(car.length ? [['ຍອດຍົກທີ່ນຳເຂົ້າ', cs0]] : []), ...(fx.length ? [['ແລກເງິນ', fxS]] : []), ['ລວມ', sum + cs0 + fxS]].map(([n, v]) => `<div><dt>${n}</dt><dd class="n">${money(v, cur)}</dd></div>`).join('')}</dl>` : ''}</section>
  ${cs.length ? `<div class="card ${c}" style="padding:4px 16px">${cs.map(x => `<button class="cat" data-a="cat" data-v="${x.cat}" aria-pressed="${f.cat === x.cat}"><span style="color:var(--ink)"><span>${esc(nameOf('cat', x.cat) || 'ບໍ່ລະບຸ')}</span><span class="n">${money(x.amount, cur)} <span class="mut sm">${Math.round(x.pct)}%</span></span></span><div class="bar" style="margin-top:4px;opacity:${f.cat && f.cat !== x.cat ? .35 : 1}"><i style="width:${x.pct}%"></i></div></button>`).join('')}</div>` : ''}
  ${car.length ? `<div><h2>ຍອດຍົກທີ່ນຳເຂົ້າ</h2><div class="list">${car.map(s => `<button class="row" data-a="carry" data-id="${s.carry.id}"><span class="g"><b class="t">${esc(s.carry.name)}</b><span class="sm mut">${dmy(s.date)}</span></span><b class="n">${money(s.amount, cur)}</b></button>`).join('')}</div></div>` : ''}
  ${fx.length ? `<div><h2>ແລກເງິນ</h2><div class="list">${fx.map(t => { const x = get('tx', t.id); return `<button class="row" data-a="tx" data-id="${t.id}"><span class="g"><b class="t">${esc(titleOf(t))}</b><span class="t sm mut"><span class="tag">ແລກເງິນ</span> ${dmy(t.date).slice(0, 5)} · ${esc(nameOf('acc', t.acc))} · ${rateText(x.cur, x.amount, x.toCur, x.toAmount, x.rate)}</span></span><b class="n ${c}">${V.k === 'in' ? '+' : '−'}${money(t.amount, cur)}</b></button>`; }).join('')}</div></div>` : ''}
  <div>${days(list, max) || `<p class="mut">ບໍ່ມີລາຍການໃນຊ່ວງນີ້.</p>`}${list.length > max ? `<button class="btn txt" data-a="more">ເບິ່ງທັງໝົດ ${list.length} ລາຍການ</button>` : ''}</div></div>`;
}
function summary(a, z) {
  const ym = z.slice(0, 7), ms = [...Array(6)].map((_, i) => addMonths(ym > today().slice(0, 7) ? today().slice(0, 7) : ym, i - 5)), data = ms.map(m => totals(m + '-01', monthEnd(m))), top = Math.max(1, ...data.flatMap(d => [d.in, d.out]));
  const block = curUsed().map(c => { const s = totals(a, z, c); if (c !== 'LAK' && !(s.in || s.out || s.save || s.saveC || s.plus || s.minus || s.fxIn || s.fxOut)) return '';
    return `<section class="eq"><span class="mut">${CUR[c]} · ${s.left < 0 ? 'ຂາດ' : 'ຍັງເຫຼືອ'}</span><div class="big n ${s.left < 0 ? 'cout' : ''}">${money(s.left, c)}</div><dl>${[['ລາຍຮັບ', s.in, 'cin', '+'], ['ລາຍຈ່າຍ', s.out, 'cout', '−'], ['ອອມ', s.save, '', '−'], ['ຍົກຕໍ່ທີ່ຕັດ', s.plus, 'cin', '+'], ['ຍົກຫັກຕໍ່ທີ່ຕັດ', s.minus, 'cout', '−'], ...(s.fxIn || s.fxOut ? [['ແລກເຂົ້າ', s.fxIn, 'cin', '+'], ['ແລກອອກ', s.fxOut, 'cout', '−']] : [])].map(([n, v, k, g]) => `<div><dt>${n}</dt><dd class="n ${k}">${v ? g : ''}${money(v, c)}</dd></div>`).join('')}</dl>${s.saveC ? `<p class="sm mut" style="margin:8px 0 0">ອອມຈາກຍອດຍົກ <span class="n">${money(s.saveC, c)}</span> (ບໍ່ກະທົບຍອດເຫຼືອ)</p>` : ''}</section>`; }).join('');
  const sv = places();
  const n = k => (k === 'del' ? S.tx.filter(t => t.del) : live().filter(t => k === 'chk' ? t.chk : t.type === k)).length;
  return `${block}<h2>6 ເດືອນ (ກີບ)</h2><div class="card"><div class="chart" role="img" aria-label="ທຽບລາຍຮັບ ແລະ ລາຍຈ່າຍ 6 ເດືອນ">${ms.map((m, i) => `<div><p><i style="background:var(--in);height:${data[i].in / top * 100}%"></i><i style="background:var(--out);height:${data[i].out / top * 100}%"></i></p>${+m.slice(5)}</div>`).join('')}</div>
  <p class="sm" style="margin:8px 0 0"><span class="cin">■</span> ຮັບ &nbsp; <span class="cout">■</span> ຈ່າຍ</p></div>
  ${sv.length ? `<h2>ເງິນອອມສະສົມ</h2><div class="list">${sv.map(([x, c, v]) => `<div class="row"><span class="g">${esc(x)}</span><b class="n">${money(v, c)}</b></div>`).join('')}</div>` : ''}
  <h2>ລາຍການອື່ນ</h2><div class="list">${[['save', 'ອອມ'], ['fx', 'ແລກເງິນ'], ['pass', 'ເງິນຜ່ານ (ຄ່າຫວຍລູກຄ້າ)'], ['skip', 'ບໍ່ໄດ້ບັນທຶກ'], ['chk', 'ຕ້ອງກວດ'], ['del', 'ຖັງຂີ້ເຫຍື້ອ']].map(([k, t]) => `<button class="row" data-a="listOf" data-v="${k}"><span class="g">${t}</span><span class="mut">${n(k)}</span></button>`).join('')}</div>`;
}

/* ---------- ຫວຍ ---------- */
function lottery() {
  const a = V.lm + '-01', z = monthEnd(V.lm), s = lotterySum(a, z), debts = openList(['cust']), rows = [...s.sold, ...s.pass].sort((x, y) => y.date.localeCompare(x.date) || (y.time || '').localeCompare(x.time || ''));
  return `<div class="top"><h1>ຂາຍຫວຍ</h1><button class="ic" data-a="rules" aria-label="ຕັ້ງ % ບໍລິສັດ">${I.gear}</button></div>
  <div class="per"><button class="ic" data-a="lm" data-v="-1" aria-label="ກ່ອນໜ້າ">${I.l}</button><b>${monthName(V.lm)}</b><button class="ic" data-a="lm" data-v="1" aria-label="ຕໍ່ໄປ">${I.r}</button></div>
  <section class="eq"><span class="mut">ລາຍຮັບຈາກສ່ວນຫຼຸດ</span><div class="big n cin">${fmt(s.income)}</div><dl>
  <div><dt>ຍອດຂາຍເຕັມ</dt><dd class="n">${fmt(s.full)}</dd></div><div><dt>ລູກຄ້າຈ່າຍແລ້ວ</dt><dd class="n">${fmt(s.paid)}</dd></div>
  <div><dt><b>${s.gap < 0 ? 'ຮັບເກີນຍອດຂາຍເດືອນນີ້' : 'ຍັງຂາດຈາກລູກຄ້າ'}</b></dt><dd class="n cpass"><b>${fmt(Math.abs(s.gap))}</b></dd></div>
  ${s.prizeIn || s.prizeOut ? `<div><dt>ເງິນລາງວັນ ຮັບ / ຈ່າຍຕໍ່</dt><dd class="n">${fmt(s.prizeIn)} / ${fmt(s.prizeOut)}</dd></div>` : ''}</dl>${s.noBill ? `<p class="sm mut">${s.noBill} ລາຍການມີແຕ່ລາຍຮັບ ບໍ່ມີຍອດເຕັມ, ຈຶ່ງບໍ່ລວມໃນຍອດຂາຍ.</p>` : ''}</section>
  <div class="two"><button class="btn in" data-a="lot">+ ບິນຫວຍ</button><button class="btn sec" data-a="pass">+ ລູກຄ້າຈ່າຍ</button></div>
  <h2>ລູກຄ້າຄ້າງຈ່າຍ</h2>${debts.length ? `<div class="list">${debts.map(rowCarry).join('')}</div>` : ''}<button class="btn txt" data-a="newCarry" data-v="cust">+ ຈົດລູກຄ້າຄ້າງ</button>
  ${rows.length ? days(rows, 1e9, false) : '<p class="mut">ຍັງບໍ່ມີລາຍການໃນເດືອນນີ້.</p>'}`;
}
function lotSheet(t) {
  const rs = lotRules(), m = { rule: t?.lot?.rule || rs[0]?.id || '', cp: t?.lot ? t.lot.coupon > 0 : true, date: t?.date || today(), acc: t?.acc || 'bcel', note: t?.note || '', ...(t?.lot || { full: 0, disc: 0, coupon: 0, paid: 0 }) };
  const rate = () => rateOn(get('rule', m.rule), m.date), auto = {};
  const calc = r => { Object.assign(m, r); };
  const s = sheet(t ? 'ແກ້ໄຂບິນຫວຍ' : 'ບິນຫວຍ', () => `${rs.length ? field('ບໍລິສັດ', sel('rule', rs.map(r => [r.id, `${r.label || r.names} (${rateOn(r, m.date).disc}%)`]), m.rule)) : `<p class="card warn">ຍັງບໍ່ໄດ້ຕັ້ງ % ບໍລິສັດຫວຍ. <button class="btn txt" data-a="rules">ຕັ້ງຕອນນີ້</button></p>`}
    <label class="ck"><input type="checkbox" data-m="cp"${m.cp ? ' checked' : ''}>ມີຄູປອງ ${rate().coupon || 0}%</label>
    <div class="two">${field('ຍອດເຕັມ', inp('full', editable(m.full), 'inputmode="decimal"'))}${field('ຈ່າຍຕົວຈິງ', inp('paid', editable(m.paid), 'inputmode="decimal"'))}${field('ສ່ວນຫຼຸດ', inp('disc', editable(m.disc), 'inputmode="decimal"'))}${field('ສ່ວນຫຼຸດຄູປອງ', inp('coupon', editable(m.coupon), 'inputmode="decimal"'))}</div>
    <p class="mut sm">ພິມຍອດເຕັມ ຫຼື ຈ່າຍຕົວຈິງ ອັນໃດອັນໜຶ່ງ, ອັນອື່ນຄິດໃຫ້ເອງ.</p>
    <div class="card r">ລາຍຮັບຂອງເຈົ້າ <b class="n cin" id="lr" style="font-size:22px">${fmt(m.full - m.paid)}</b></div>
    <div class="two">${field('ວັນທີ', inp('date', m.date, 'type="date"'))}${field('ບັນຊີ', sel('acc', accs(), m.acc))}</div>${field('ລາຍລະອຽດ', inp('note', m.note))}
    <button class="btn" data-a="save">ບັນທຶກ</button>${t ? `<button class="btn bad" data-a="del">ລຶບ</button>` : ''}`, {
    set(k, v) {
      if (['full', 'paid', 'disc', 'coupon'].includes(k)) {
        const n = parseNum(v) || 0;
        if (k === 'full') calc(fromFull(n, rate(), m.cp)); else if (k === 'paid') calc(fromPaid(n, rate(), m.cp)); else { m[k] = n; m.paid = m.full - m.disc - m.coupon; }
        for (const f of ['full', 'paid', 'disc', 'coupon']) if (f !== k) s.box.querySelector(`[data-m=${f}]`).value = editable(m[f]);
        s.box.querySelector('#lr').textContent = fmt(m.full - m.paid); m.src = k === 'paid' || k === 'full' ? k : m.src;
      } else { m[k] = v; if (k === 'rule' || k === 'cp' || k === 'date') { if (m.paid) calc(m.src === 'full' ? fromFull(m.full, rate(), m.cp) : fromPaid(m.paid, rate(), m.cp)); s.draw(); } }
    },
    async save() {
      if (!(m.full > m.paid && m.paid > 0)) throw Error('ຍອດເຕັມຕ້ອງຫຼາຍກວ່າຈ່າຍຕົວຈິງ');
      await put('tx', { ...(t || { id: uid(), at: Date.now(), time: '' }), type: 'in', cur: 'LAK', cat: 'lottery', acc: m.acc, date: m.date, note: m.note || 'ຂາຍຫວຍ', amount: m.full - m.paid, raw: m.paid, chk: undefined, lot: { full: m.full, disc: m.disc, coupon: m.coupon, paid: m.paid, draw: t?.lot?.draw, rule: m.rule, est: false } });
      s.close(); toast('ບັນທຶກແລ້ວ');
    }, async del() { await trash(t); s.close(); }
  });
}

/* ---------- ເງິນໃຊ້ໄດ້ຕໍ່ມື້ ---------- */
function spendCard() {
  const cur = viewCur(), x = spendable(today(), cur), M = v => money(v, cur);
  if (x.state === 'unset') return `<button class="card spend" data-a="budget"><span class="mut">ມື້ນີ້ໃຊ້ໄດ້ອີກ</span><b>ຍັງບໍ່ໄດ້ຕັ້ງວົງເງິນ</b><span class="sm mut">ເດືອນນີ້ຍັງບໍ່ມີລາຍຮັບ${cur === 'LAK' ? '' : CUR[cur]}. <u>ຕັ້ງວົງເງິນ</u></span></button>`;
  if (x.state === 'none') return `<button class="card spend" data-a="budget"><span class="mut">ມື້ນີ້ໃຊ້ໄດ້ອີກ</span><b class="big n">${M(0)}</b><span class="sm cpass">${x.why}</span></button>`;
  const over = x.more < 0, bad = x.rest < 0;
  return `<button class="card spend" data-a="budget"><span class="mut">${over ? 'ມື້ນີ້ໃຊ້ເກີນ' : 'ມື້ນີ້ໃຊ້ໄດ້ອີກ'}</span><b class="big n ${over ? 'cout' : ''}">${M(Math.abs(x.more))}</b>
  ${bad ? `<span class="sm cout">ເດືອນນີ້ໃຊ້ເກີນວົງເງິນ <span class="n">${M(-x.rest)}</span></span>` : over ? `<span class="sm">${x.next === null ? 'ມື້ນີ້ແມ່ນມື້ສຸດທ້າຍຂອງເດືອນ' : `ມື້ອື່ນເຫຼືອມື້ລະ <b class="n">${M(x.next)}</b>`}</span>` : ''}
  <span class="tri"><span><small>ເຫຼືອທັງເດືອນ</small><b class="n">${M(x.rest)}</b></span><span><small>ສະເລ່ຍຕໍ່ມື້</small><b class="n">${M(x.avg)}</b></span><span><small>ມື້ທີ່ເຫຼືອ</small><b class="n">${x.days}</b></span></span></button>`;
}
// ວິທີຄິດເປັນແຖວ ແລະ ຕັ້ງຄ່າ. ແຖວປ່ຽນຕາມຄ່າທີ່ກຳລັງເລືອກ
function spendSheet() {
  const ym = today().slice(0, 7), m = { cur: viewCur() };
  const load = () => { const L = limitAt(S.meta.limits, m.cur, ym); m.mode = L.mode; m.amt = editable(L.amount || S.meta.limits?.[m.cur]?.saved || 0, m.cur); m.only = L.only ? '1' : ''; }; load();
  const val = () => m.amt.trim() ? parseNum(m.amt, m.cur) : 0;
  const view = () => {
    const n = val(); if (m.mode === 'manual' && !(n > 0)) return `<p class="cout">ໃສ່ຈຳນວນເງິນ</p>`;
    const x = spendable(today(), m.cur, { mode: m.mode, amount: n }), t = x.t, M = v => money(v, m.cur), row = (l, v, g = '', c = '') => `<div><dt>${l}</dt><dd class="n ${c}">${g}${M(v)}</dd></div>`, big = (l, v) => `<div><dt><b>${l}</b></dt><dd class="n"><b>${M(v)}</b></dd></div>`;
    if (x.state === 'unset') return '<p class="mut">ເດືອນນີ້ຍັງບໍ່ມີລາຍຮັບ, ຍົກຕໍ່ ຫຼື ແລກເຂົ້າ. ເລືອກ "ກຳນົດເອງ" ເພື່ອຕັ້ງວົງເງິນ.</p>';
    const opt = (l, v, g, c) => v ? row(l, v, g, c) : '';
    return `<section class="eq"><dl>${x.manual ? row('ຈຳນວນທີ່ຕັ້ງ', n) : row('ລາຍຮັບ', t.in, '+', 'cin') + opt('ຍົກຕໍ່ (ເຂົ້າເງິນໃຊ້ໄດ້)', t.plus, '+', 'cin')}${opt('ຍົກຫັກຕໍ່ (ເປັນລາຍຈ່າຍ)', t.minus, '−', 'cout')}${x.manual ? '' : opt('ແລກເຂົ້າ', t.fxIn, '+', 'cin') + opt('ແລກອອກ', t.fxOut, '−', 'cout') + opt(`ກັນໄວ້ອອມ${x.reserve > t.save ? ` <span class="mut sm">(ເປົ້າ ${M(x.goal)}${x.carried ? ` − ຈາກຍອດຍົກ ${M(x.carried)}` : ''})</span>` : ' <span class="mut sm">(ອອມໄປແລ້ວ)</span>'}`, x.reserve, '−')}${big('ວົງເງິນເດືອນນີ້', x.limit)}${x.state === 'none' ? '' : row(`ສະເລ່ຍຕໍ່ມື້ (÷ ${x.total} ມື້)`, x.avg) + row('ຈ່າຍກ່ອນມື້ນີ້', x.before, '−', 'cout') + big(`ມື້ນີ້ໃຊ້ໄດ້ (÷ ເຫຼືອ ${x.days} ມື້)`, x.today) + row('ຈ່າຍມື້ນີ້', x.spent, '−', 'cout') + big(x.more < 0 ? 'ໃຊ້ເກີນມື້ນີ້' : 'ໃຊ້ໄດ້ອີກ', Math.abs(x.more))}</dl></section>${x.why ? `<p class="cpass">${x.why}.</p>` : ''}`;
  };
  const s = sheet('ເງິນໃຊ້ໄດ້', () => `${field('ສະກຸນ', sel('cur', curName, m.cur))}<div id="spv">${view()}</div><h2>ຕັ້ງວົງເງິນ</h2>${seg('md', [['auto', 'ອັດຕະໂນມັດ'], ['manual', 'ກຳນົດເອງ']], m.mode)}${m.mode === 'manual' ? field('ວົງເງິນຕໍ່ເດືອນ', inp('amt', m.amt, 'inputmode="decimal" placeholder="0"')) : '<p class="mut sm">ຄິດຈາກລາຍຮັບເດືອນນີ້ ຫັກເງິນອອມ.</p>'}${seg('sc', [['', 'ທຸກເດືອນຕໍ່ໄປ'], ['1', 'ສະເພາະເດືອນນີ້']], m.only)}<button class="btn" data-a="save">ບັນທຶກ</button>`, {
    md(d) { m.mode = d.v; s.draw(); }, sc(d) { m.only = d.v; s.draw(); },
    set(k, v) { m[k] = v; if (k === 'cur') { load(); s.draw(); } else s.box.querySelector('#spv').innerHTML = view(); },
    async save() { const n = val(); if (m.mode === 'manual' && !(n > 0)) throw Error('ໃສ່ຈຳນວນເງິນກ່ອນ'); await setMeta('limits', setLimit(S.meta.limits, m.cur, ym, m.mode, n, !!m.only)); await setMeta('viewCur', m.cur); s.close(); redraw(); toast('ບັນທຶກແລ້ວ'); }
  });
}

/* ---------- ອອມ ---------- */
const hasLimit = c => S.meta.limits?.[c]?.list?.some(x => x.mode === 'manual');
const hasGoal = c => ['m', 'y'].some(k => S.meta.goals?.[c]?.[k]?.some(g => g.amount > 0));
// ສະກຸນທີ່ມີລາຍການ, ເປົ້າ ຫຼື ວົງເງິນ; ມີແຕ່ກີບ ບໍ່ສະແດງປຸ່ມ
const curShown = () => { const u = curUsed(); return Object.keys(CUR).filter(c => u.includes(c) || hasGoal(c) || hasLimit(c)); };
const viewCur = () => curShown().includes(S.meta.viewCur) ? S.meta.viewCur : 'LAK';
const curSeg = () => { const L = curShown(); return L.length > 1 ? seg('vcur', curName.filter(([c]) => L.includes(c)), viewCur()) : ''; };
function goalCard(title, { saved, goal }, kind, cur, extra = '') {
  const ok = saved >= goal, M = v => money(v, cur);
  return `<div class="card"><div class="ln"><b>${title}</b><button class="goal" data-a="goal" data-v="${kind}">${goal ? 'ປ່ຽນເປົ້າ' : 'ຕັ້ງເປົ້າ'}</button></div><div class="ln" style="flex-wrap:wrap;row-gap:0"><b class="n ${saved < 0 ? 'cout' : 'cin'}" style="font-size:22px">${M(saved)}</b>${goal ? `<span class="mut n">ເປົ້າ ${M(goal)}</span>` : '<span class="mut">ຍັງບໍ່ໄດ້ຕັ້ງເປົ້າ</span>'}</div>
  ${goal ? `<div class="bar cin" style="margin:6px 0"><i style="width:${Math.max(0, Math.min(100, saved / goal * 100))}%"></i></div><div class="ln sm"><span>${ok ? '<span class="cin">ຮອດເປົ້າແລ້ວ</span>' : `ຍັງຂາດ <b class="n">${M(goal - saved)}</b>`}</span><span class="mut n">${Math.max(0, Math.floor(saved / goal * 100))}%</span></div>` : ''}${extra}</div>`;
}
function saveView() {
  const cur = viewCur(), d = savings(cur, today()), P = places(), M = v => money(v, cur), top = Math.max(1, ...d.hist.map(h => Math.max(h.saved, h.goal)));
  return `<div class="top"><h1>ອອມ</h1></div><div class="stack">${curSeg()}
  ${goalCard(monthName(d.month.ym), d.month, 'm', cur)}
  ${goalCard('ປີ ' + today().slice(0, 4), d.year, 'y', cur, d.need ? `<p class="sm" style="margin:8px 0 0">ຄວນອອມເດືອນລະ <b class="n">${M(d.need)}</b> <span class="mut">ຈຶ່ງຈະຮອດເປົ້າປີ</span></p>` : '')}
  <div class="two"><button class="btn in" data-a="saveIn">+ ອອມ</button><button class="btn sec" data-a="saveOut">ຖອນ</button></div></div>
  <h2>ເງິນອອມສະສົມ</h2>${P.length ? `<div class="list">${P.map(([x, c, v]) => `<div class="row"><span class="g">${esc(x)}</span><b class="n ${v < 0 ? 'cout' : ''}">${money(v, c)}${c === 'LAK' ? ' ₭' : ''}</b></div>`).join('')}</div>` : '<p class="mut">ຍັງບໍ່ມີເງິນອອມ.</p>'}
  <h2>12 ເດືອນຫຼ້າສຸດ</h2><div class="card">${d.hist.map(h => `<div class="hist"><div class="ln sm"><span>${monthName(h.ym)}</span><span class="n"><b>${M(h.saved)}</b>${h.goal ? ` <span class="mut">/ ${M(h.goal)}</span>${h.saved >= h.goal ? ' <span class="cin">✓</span>' : ''}` : ''}</span></div><div class="bar cin"><i style="width:${Math.max(0, h.saved / (h.goal || top) * 100)}%"></i></div></div>`).join('')}</div>
  <button class="btn txt" data-a="listOf" data-v="save">ເບິ່ງລາຍການອອມທັງໝົດ</button>`;
}
function goalSheet(kind = 'm') {
  const ym = today().slice(0, 7), y = +ym.slice(0, 4), m = { kind, cur: viewCur(), from: '', amt: '' };
  const froms = () => m.kind === 'm' ? [...Array(12)].map((_, i) => addMonths(ym, i)).map(k => [k, monthName(k)]) : [y, y + 1, y + 2].map(k => [String(k), 'ປີ ' + k]);
  const fill = () => { m.from = froms()[0][0]; m.amt = editable(goalAt(S.meta.goals, m.cur, m.kind, m.from), m.cur); }; fill();
  const view = () => { const n = m.amt.trim() ? parseNum(m.amt, m.cur) : 0, L = (S.meta.goals?.[m.cur]?.[m.kind] || []).filter(g => g.from > froms()[0][0]), lab = k => m.kind === 'm' ? monthName(k) : 'ປີ ' + k;
    return `<div class="r">${isNaN(n) ? '<span class="cout">ຈຳນວນບໍ່ຖືກຕ້ອງ</span>' : n ? `<b class="n">${money(n, m.cur)}${m.cur === 'LAK' ? ' ₭' : ''}</b> / ${m.kind === 'm' ? 'ເດືອນ' : 'ປີ'}` : '<span class="mut">ບໍ່ມີເປົ້າ</span>'}</div>${L.length ? `<p class="mut sm">ຕັ້ງໄວ້ລ່ວງໜ້າ: ${L.map(g => `${lab(g.from)} = ${g.amount ? money(g.amount, m.cur) : 'ບໍ່ມີເປົ້າ'}`).join(', ')}. ອັນທີ່ຢູ່ຫຼັງເວລາທີ່ເລືອກ ຈະຖືກແທນ.</p>` : ''}`; };
  const s = sheet('ເປົ້າໝາຍອອມ', () => `${seg('gk', [['m', 'ຕໍ່ເດືອນ'], ['y', 'ຕໍ່ປີ']], m.kind)}<div class="two">${field('ເປົ້າ', inp('amt', m.amt, 'inputmode="decimal" placeholder="0"'))}${field('ສະກຸນ', sel('cur', curName, m.cur))}</div><div id="gv">${view()}</div>${field('ເລີ່ມໃຊ້ຕັ້ງແຕ່', sel('from', froms(), m.from))}<p class="mut sm">ເດືອນ ແລະ ປີ ກ່ອນນັ້ນບໍ່ປ່ຽນ. ປະຫວ່າງ ຫຼື 0 = ບໍ່ມີເປົ້າ.</p><button class="btn" data-a="save">ບັນທຶກ</button>`, {
    gk(d) { m.kind = d.v; fill(); s.draw(); },
    set(k, v) { m[k] = v; if (k === 'cur') { fill(); s.draw(); } else if (k === 'amt') s.box.querySelector('#gv').innerHTML = view(); },
    async save() { const n = m.amt.trim() ? parseNum(m.amt, m.cur) : 0; if (!(n >= 0)) throw Error('ຈຳນວນບໍ່ຖືກຕ້ອງ'); await setMeta('goals', setGoal(S.meta.goals, m.cur, m.kind, m.from, n)); if (n) await setMeta('viewCur', m.cur); s.close(); toast('ບັນທຶກແລ້ວ'); }
  });
}

/* ---------- ຍອດຍົກ ---------- */
const rowCarry = c => `<button class="row" data-a="carry" data-id="${c.id}"><span class="g"><b class="t">${esc(c.name)}</b><span class="t sm mut">${KIND[c.kind]} · ${status(c)}${settled(c) && rest(c) ? ` ${money(settled(c), c.cur)}` : ''}</span></span><b class="n ${c.kind === 'minus' ? 'cout' : c.kind === 'plus' ? 'cin' : 'cpass'}">${money(rest(c) || c.amount, c.cur)}</b></button>`;
function carryView() {
  const ym = addMonths(today().slice(0, 7), -1), sug = curUsed().map(c => [c, totals(ym + '-01', monthEnd(ym), c).left]).filter(([c, v]) => v && live().some(t => t.date.startsWith(ym) && (t.cur === c || t.toCur === c)) && !S.carry.some(x => x.from === ym && x.cur === c));
  const grp = k => { const L = openList([k]); return `<h2>${k === 'minus' ? 'ຍົກຫັກຕໍ່ (ລາຍຈ່າຍ)' : 'ຍົກຕໍ່ (ລາຍຮັບ)'}</h2>${L.length ? `<div class="list">${L.map(rowCarry).join('')}</div>` : '<p class="mut">ບໍ່ມີຍອດຄ້າງ.</p>'}`; }, old = S.carry.filter(c => c.kind !== 'cust' && rest(c) <= 0).sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="top"><h1>ຍອດຍົກ</h1></div><div class="stack">${sug.map(([c, v]) => `<div class="card"><p style="margin:0 0 10px">${monthName(ym)} ${v < 0 ? 'ຂາດ' : 'ເຫຼືອ'} <b class="n">${money(Math.abs(v), c)}</b> ຍັງບໍ່ໄດ້ຍົກ</p><button class="btn sec" data-a="newCarry" data-v="${v < 0 ? 'minus' : 'plus'}" data-amt="${Math.abs(v)}" data-cur="${c}" data-from="${ym}">ສ້າງຍອດຍົກ</button></div>`).join('')}
  <div class="two"><button class="btn out" data-a="newCarry" data-v="minus">+ ຍົກຫັກຕໍ່</button><button class="btn in" data-a="newCarry" data-v="plus">+ ຍົກຕໍ່</button></div></div>${grp('minus')}${grp('plus')}${old.length ? `<h2>ຕັດໝົດແລ້ວ</h2><div class="list">${old.map(rowCarry).join('')}</div>` : ''}`;
}
function newCarry({ v: kind, amt, cur = 'LAK', from }, _e, _x, c) {
  const m = { kind, amt: c ? editable(c.amount, c.cur) : amt ? editable(+amt, cur) : '', cur: c?.cur || cur, name: c?.name || (from ? `${kind === 'minus' ? 'ຂາດ' : 'ເຫຼືອ'}ຈາກ${monthName(from)}` : ''), date: c?.date || today(), note: c?.note || '' };
  const s = sheet(c ? 'ແກ້ໄຂ' : KIND[kind], () => `<div class="two">${field('ຈຳນວນ', inp('amt', m.amt, 'inputmode="decimal"'))}${field('ສະກຸນເງິນ', c?.settles?.length ? `<input value="${esc(CUR[m.cur])}" disabled>` : sel('cur', curName, m.cur))}</div>${field(kind === 'cust' ? 'ຊື່ລູກຄ້າ' : 'ຊື່ລາຍການ', inp('name', m.name, `placeholder="${kind === 'minus' ? 'ເຊັ່ນ ຄ່າລົດ' : ''}"`))}${field('ວັນທີ', inp('date', m.date, 'type="date"'))}${field('ໝາຍເຫດ', inp('note', m.note))}<button class="btn" data-a="save">ບັນທຶກ</button>`, {
    set(k, v) { m[k] = v; }, async save() {
      const n = parseNum(m.amt, m.cur); if (!(n > 0)) throw Error('ໃສ່ຈຳນວນເງິນກ່ອນ'); if (!m.name.trim()) throw Error('ໃສ່ຊື່ກ່ອນ'); if (c && n < settled(c)) throw Error('ຈຳນວນນ້ອຍກວ່າຍອດທີ່ຕັດແລ້ວ');
      await put('carry', { ...(c || { settles: [], from }), kind, amount: n, cur: m.cur, name: m.name.trim(), date: m.date, note: m.note }); s.close(); toast('ບັນທຶກແລ້ວ');
    }
  });
}
function carrySheet(id) {
  const m = { amt: '', date: today(), note: '' }, c = () => get('carry', id); m.amt = editable(rest(c()), c().cur);
  const s = sheet(c().name, () => { const k = c(); return `<section class="eq"><span class="mut">${KIND[k.kind]} · ${status(k)}</span><div class="big n">${money(rest(k), k.cur)}</div><dl><div><dt>ຍອດຕັ້ງ ${dmy(k.date)}</dt><dd class="n">${money(k.amount, k.cur)}</dd></div>${(k.settles || []).map(x => `<div><dt>${k.kind === 'cust' ? 'ຕັດ' : MODE[modeOf(k, x)]} ${dmy(x.date)}${get('tx', x.tx)?.carry ? ' · ' + esc(nameOf('acc', get('tx', x.tx).to)) : ''}${x.note ? ' · ' + esc(x.note) : ''} <button class="cout sm undo" data-a="undo" data-id="${x.id}">ຍົກເລີກ</button></dt><dd class="n">−${money(x.amount, k.cur)}</dd></div>`).join('')}</dl>${k.note ? `<p class="mut">${esc(k.note)}</p>` : ''}</section>
    ${rest(k) > 0 && k.kind !== 'cust' ? `<div class="stack" style="margin-bottom:12px">${WAYS[k.kind].map((o, i) => `<button class="btn ${i ? 'sec' : ''}" data-a="mode" data-v="${o}">${o === 'expense' ? 'ຍົກເປັນລາຍຈ່າຍເດືອນນີ້' : MODE[o]}</button>`).join('')}</div>` : rest(k) > 0 ? `<h2>ລູກຄ້າຈ່າຍ</h2><div class="two">${field('ຈຳນວນ', inp('amt', m.amt, 'inputmode="decimal"'))}${field('ວັນທີ', inp('date', m.date, 'type="date"'))}</div>${field('ໝາຍເຫດ', inp('note', m.note))}<button class="btn" data-a="do">ຮັບເງິນແລ້ວ</button><button class="btn sec" data-a="bad">ລູກຄ້າບໍ່ຈ່າຍ → ບັນທຶກເປັນລາຍຈ່າຍ</button>` : ''}
    <div class="two"><button class="btn txt" data-a="edit">ແກ້ໄຂ</button><button class="btn bad" data-a="del">ລຶບ</button></div>`; }, {
    set(k, v) { m[k] = v; }, mode(d) { settleSheet(id, d.v, () => s.draw()); }, async undo(d) { const own = get('tx', c().settles.find(y => y.id === d.id).tx)?.carry; if (await ask('ຍົກເລີກການຕັດ', `ຍອດນີ້ຈະກັບໄປເປັນຍອດຄ້າງ${own ? ' ແລະ ເງິນອອມຈະກັບຄືນເກົ່າ' : ''}.`, 'ຍົກເລີກການຕັດ')) { await unsettle(c(), d.id); m.amt = editable(rest(c()), c().cur); s.draw(); } },
    async do() { const k = c(), n = parseNum(m.amt, k.cur), tx = uid(); if (!(n > 0) || n > rest(k)) throw Error('ຈຳນວນຕ້ອງບໍ່ເກີນຍອດທີ່ຍັງຄ້າງ');
      await put('tx', { id: tx, type: 'pass', kind: 'cust', dir: 'in', amount: n, cur: k.cur, acc: 'cash', date: m.date, time: '', note: k.name, at: Date.now() });
      await settle(k, { amount: n, date: m.date, note: m.note, tx }); s.close(); toast('ຕັດແລ້ວ'); },
    async bad() { const k = c(), n = rest(k); if (!await ask('ລູກຄ້າບໍ່ຈ່າຍ', `${money(n, k.cur)} ຈະກາຍເປັນລາຍຈ່າຍຂອງເຈົ້າ.`, 'ບັນທຶກເປັນລາຍຈ່າຍ', 1)) return; const tx = uid(); await put('tx', { id: tx, type: 'out', cat: 'oout', amount: n, cur: k.cur, acc: 'cash', date: today(), time: '', note: `${k.name} ບໍ່ຈ່າຍຄ່າຫວຍ`, at: Date.now() }); await settle(k, { amount: n, date: today(), note: 'ອອກແທນ', tx }); s.close(); },
    edit() { const k = c(); s.close(); newCarry({ v: k.kind }, 0, 0, k); }, async del() { if (await ask('ລຶບຍອດຍົກ', `ລຶບພ້ອມປະຫວັດການຕັດ${c().settles?.some(x => get('tx', x.tx)?.carry) ? ' ແລະ ລາຍການອອມທີ່ມາຈາກຍອດນີ້' : ''}. ກູ້ຄືນບໍ່ໄດ້.`, 'ລຶບ', 1)) { await dropCarry(c()); s.close(); } }
  });
}

// ຕັດຍອດຍົກ 1 ເທື່ອ: ໃສ່ຈຳນວນ, ວັນທີ, ບ່ອນອອມ ແລະ ເບິ່ງຜົນກ່ອນຢືນຢັນ
function settleSheet(id, mode, after) {
  const c = get('carry', id), m = { amt: editable(rest(c), c.cur), date: today(), note: '', acc: mode === 'save' ? accs(true)[0]?.[0] || '' : '?' }, M = v => money(v, c.cur);
  const view = () => {
    const n = parseNum(m.amt, c.cur); if (!(n > 0) || n > rest(c)) return `<p class="cout" style="margin:0">ຈຳນວນຕ້ອງບໍ່ເກີນ ${M(rest(c))}</p>`; if (!m.date) return '<p class="cout" style="margin:0">ເລືອກວັນທີກ່ອນ</p>';
    const ym = m.date.slice(0, 7), left = totals(ym + '-01', monthEnd(ym), c.cur).left, d = mode === 'expense' ? -n : mode === 'spend' ? n : 0, rows = [['ຍອດຄ້າງ', rest(c), rest(c) - n], [`ຍັງເຫຼືອ ${monthName(ym)}`, left, left + d]]; let low = '';
    if (get('acc', m.acc)) { const v = savedAt(m.acc, c.cur), w = mode === 'save' ? v + n : v - n; rows.push([`ເງິນອອມ ${esc(nameOf('acc', m.acc))}`, v, w]); if (w < 0) low = '<p class="cpass sm" style="margin:8px 0 0">ເງິນອອມໃນແອັບບໍ່ພໍ, ຍອດອອມຈະຕິດລົບ.</p>'; }
    return `${rows.map(([t, a, b]) => `<div class="ln" style="flex-wrap:wrap;column-gap:12px;row-gap:0"><span>${t}</span><span class="n">${a === b ? `${M(a)} <span class="mut sm">ບໍ່ປ່ຽນ</span>` : `${M(a)} → <b>${M(b)}</b>`}</span></div>`).join('')}<p class="mut sm" style="margin:8px 0 0">${{ expense: 'ນັບເປັນລາຍຈ່າຍຂອງເດືອນນັ້ນ.', clear: 'ບໍ່ນັບເປັນລາຍຈ່າຍ.', save: 'ເພີ່ມເງິນອອມ, ບໍ່ນັບເປັນລາຍຮັບ.', spend: 'ເພີ່ມເງິນໃຊ້ໄດ້ຂອງເດືອນນັ້ນ.' }[mode]}</p>${low}`;
  };
  const from = accs(true).map(([k, n]) => [k, `${mode === 'clear' ? 'ເງິນອອມ: ' : ''}${n} (${M(savedAt(k, c.cur))})`]);
  const s = sheet(MODE[mode], () => `<p class="mut" style="margin:0">${esc(c.name)}</p><div class="two">${field('ຈຳນວນ', inp('amt', m.amt, 'inputmode="decimal"'))}${field('ວັນທີ', inp('date', m.date, 'type="date"'))}</div>${mode === 'clear' ? field('ໃຊ້ເງິນຈາກ', sel('acc', [['?', 'ເລືອກ'], ...from, ['', 'ແຫຼ່ງອື່ນ']], m.acc)) : mode === 'save' ? field('ບ່ອນອອມ', sel('acc', from, m.acc)) : ''}${field('ໝາຍເຫດ', inp('note', m.note))}<div class="card" id="pre">${view()}</div><button class="btn" data-a="do">ຢືນຢັນ</button>`, {
    set(k, v) { m[k] = v; s.box.querySelector('#pre').innerHTML = view(); },
    async do() { if (m.acc === '?' && mode === 'clear') throw Error('ເລືອກວ່າໃຊ້ເງິນຈາກໃສກ່ອນ'); if (!m.date) throw Error('ເລືອກວັນທີກ່ອນ'); await settle(get('carry', id), { amount: parseNum(m.amt, c.cur), date: m.date, note: m.note.trim(), mode, acc: get('acc', m.acc) ? m.acc : '' }); s.close(); after(); toast('ຕັດແລ້ວ'); }
  });
}

/* ---------- ຈົດດ້ວຍມື ---------- */
// ໝວດທີ່ໃຊ້ເລື້ອຍຢູ່ໜ້າສຸດ
function byUse(kind, cur, first) { const since = addDays(today(), -90), n = {}; live().forEach(t => { if (t.date >= since && t.cat) n[t.cat] = (n[t.cat] || 0) + 1; }); const sc = k => k === first && !['none', 'inone'].includes(k) ? 1e9 : ['none', 'inone'].includes(k) ? -1 : n[k] || 0; return cats(kind, cur).map((c, i) => [c, i]).sort((a, b) => sc(b[0][0]) - sc(a[0][0]) || a[1] - b[1]).map(x => x[0]); }
// ລາຍການທີ່ຈົດຊ້ຳຢ່າງໜ້ອຍ 2 ເທື່ອ → ປຸ່ມລັດ
function frequent(type) { const since = addDays(today(), -120), g = {}; live().forEach(t => { if (t.type !== type || t.lot || t.date < since || (!t.note && ['none', 'inone', undefined].includes(t.cat)) || t.cat === 'lottery') return; const k = [t.cat, t.note, t.amount, t.cur].join('|'); (g[k] ||= { ...t, n: 0 }).n++; }); return Object.values(g).filter(x => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 6); }
const trash = async t => { if (ownerOf(t)) throw Error('ລາຍການນີ້ມາຈາກຍອດຍົກ, ຍົກເລີກໄດ້ໃນໜ້າຍອດຍົກເທົ່ານັ້ນ'); await put('tx', { ...t, del: Date.now() }); toast('ລຶບແລ້ວ', 'ກູ້ຄືນ', async () => { const { del, ...x } = get('tx', t.id); await put('tx', x); draw(); }); };
function entry(t, init = {}) {
  const last = S.meta.lastAcc || 'bcel';
  const m = { type: 'out', str: t ? editable(t.amount, t.cur) : '', cur: 'LAK', acc: last, to: 'easygold', note: '', date: today(), split: false, kind: 'cust', dir: 'in', ...init, ...t }; if (init.amount && !t) m.str = editable(init.amount, m.cur);
  const first = m.cat, parts = []; const kind = () => m.type === 'in' ? 'in' : 'out'; m.cat ||= m.type === 'in' ? 'inone' : 'none';
  const res = () => evalExpr(m.str, m.cur);
  const prev = () => { const r = res(); return !m.str ? (m.cur === 'LAK' && !t ? '<span class="mut">30 = 30.000 ກີບ</span>' : '') : !r.ok ? '<span class="cout">ຈຳນວນບໍ່ຖືກຕ້ອງ</span>' : `${r.parts.length > 1 ? r.parts.map(p => fmt(p, m.cur)).join(' + ').replace(/\+ −/g, '− ') + ' = ' : ''}<b class="n">${money(r.total, m.cur)}</b> ${m.cur === 'LAK' ? 'ກີບ' : ''}`; };
  const upd = () => { const qk = s.box.querySelector('#qk'); if (qk) qk.hidden = !!m.str; const am = s.box.querySelector('.amt'); if (am.value !== m.str) am.value = m.str; s.box.querySelector('#pv').innerHTML = prev(); const can = !t && res().ok && res().parts.length > 1 && res().parts.every(p => p > 0) && ['in', 'out'].includes(m.type), w = s.box.querySelector('#sp'); if (can) w.querySelector('span').textContent = `ແຍກເປັນ ${res().parts.length} ລາຍການ`; if (w.hidden === can || m.split) { if (!can) m.split = false; s.draw(); } };
  const chip = (a, k, n, on) => `<button class="chip" data-a="${a}" data-v="${k}" aria-pressed="${!!on}">${esc(n)}</button>`, yest = addDays(today(), -1), quick = t || init.amount ? [] : frequent(m.type);
  const s = sheet(t ? 'ແກ້ໄຂ' : 'ຈົດໃໝ່', () => { const r = res(), can = !t && r.ok && r.parts.length > 1 && r.parts.every(p => p > 0) && ['in', 'out'].includes(m.type);
    if (m.split) r.parts.forEach((p, i) => { parts[i] ||= { cat: m.cat, note: '' }; });
    return `<div class="ehd">${m.type === 'pass' ? seg('pk', [['cust', 'ລູກຄ້າຈ່າຍ'], ['prize', 'ເງິນລາງວັນ']], m.kind) : seg('type', [['out', 'ຈ່າຍ'], ['in', 'ຮັບ'], ['save', 'ອອມ'], ...(t || init.rec ? [] : [['fx', 'ແລກເງິນ']])], m.type)}<button class="ic" data-a="close" aria-label="ປິດ">${I.x}</button></div>
    <div class="mid">${t?.chk ? `<p class="card warn sm">ຕ້ອງກວດ: ${esc(t.chk)}</p>` : ''}
    <input class="amt" data-m="str" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${esc(m.str)}" placeholder="0" aria-label="ຈຳນວນ"><div class="r sm" id="pv">${prev()}</div>
    ${quick.length ? `<div class="chips scroll" id="qk"${m.str ? ' hidden' : ''}>${quick.map((q, i) => `<button class="chip q" data-a="quick" data-v="${i}">${esc(q.note || nameOf('cat', q.cat))} <b class="n">${money(q.amount, q.cur)}</b></button>`).join('')}</div>` : ''}
    <div id="sp"${can ? '' : ' hidden'}><label class="ck"><input type="checkbox" data-m="split"${m.split ? ' checked' : ''}><span>ແຍກເປັນ ${r.parts.length} ລາຍການ</span></label></div>
    ${m.split ? r.parts.map((p, i) => `<div class="card"><b class="n">${money(p, m.cur)}</b><div class="two" style="margin-top:6px"><select data-m="p.cat" data-i="${i}" aria-label="ໝວດ">${opts(cats(kind()), parts[i].cat)}</select><input data-m="p.note" data-i="${i}" value="${esc(parts[i].note)}" placeholder="ລາຍລະອຽດ" enterkeyhint="done"></div></div>`).join('')
      : (['in', 'out'].includes(m.type) ? `<div class="chips scroll" data-keep="cat">${byUse(kind(), m.cat, first).map(([k, n]) => chip('cat', k, n, k === m.cat)).join('')}</div>` : m.type === 'save' ? `<div class="chips scroll">${accs(true).map(([k, n]) => chip('to', k, n, k === m.to)).join('')}${chip('back', '', 'ຖອນອອກມາໃຊ້', m.back)}</div>` : m.kind === 'prize' ? `<div class="chips">${chip('dir', 'in', 'ໄດ້ຮັບ', m.dir === 'in')}${chip('dir', 'out', 'ຈ່າຍຕໍ່ລູກຄ້າ', m.dir === 'out')}</div>` : '') + `<input data-m="note" value="${esc(m.note)}" enterkeyhint="done" placeholder="${m.type === 'pass' ? 'ຊື່ລູກຄ້າ (ບໍ່ບັງຄັບ)' : 'ລາຍລະອຽດ (ບໍ່ບັງຄັບ)'}" aria-label="ລາຍລະອຽດ">`}
    <div class="chips scroll" data-keep="opt">${chip('day', today(), 'ມື້ນີ້', m.date === today())}${chip('day', yest, 'ມື້ວານ', m.date === yest)}<label class="chip dt" aria-pressed="${![today(), yest].includes(m.date)}">${[today(), yest].includes(m.date) ? 'ວັນອື່ນ' : dmy(m.date)}<input type="date" data-m="date" value="${m.date}" aria-label="ວັນທີ"></label><select class="chip" data-m="acc" aria-label="ບັນຊີ">${opts(accs(), m.acc)}</select><select class="chip" data-m="cur" aria-label="ສະກຸນເງິນ">${opts(curName, m.cur)}</select>${t ? '<button class="chip cout" data-a="del">ລຶບ</button>' : ''}</div></div>
    <div class="ops">${[['+', '+'], ['-', '−'], ['000', '000']].map(([k, n]) => `<button data-stay data-a="op" data-v="${k}" aria-label="${n}">${n}</button>`).join('')}<button class="btn" data-a="save">ບັນທຶກ</button></div>`; }, { bare: true,
    quick(d) { const q = quick[d.v]; Object.assign(m, { cat: q.cat, note: q.note || '', cur: q.cur, str: editable(q.amount, q.cur) }); s.draw(); }, day(d) { m.date = d.v; s.draw(); }, to(d) { m.to = d.v; s.draw(); }, back() { m.back = !m.back; s.draw(); },
    // ປຸ່ມຊ່ວຍ: keyboard ຕົວເລກຂອງໂທລະສັບບໍ່ມີ + ແລະ −
    op(d) { const e = s.box.querySelector('.amt'); let v = e.value, p = document.activeElement === e ? e.selectionStart : v.length; const left = v.slice(0, p);
      if (d.v === '000') { if (/\d$/.test(left)) { v = left + d.v + v.slice(p); p += 3; } } else if (/[+-]$/.test(left)) v = left.slice(0, -1) + d.v + v.slice(p); else if (left) { v = left + d.v + v.slice(p); p++; }
      e.value = m.str = v; e.focus({ preventScroll: true }); e.setSelectionRange(p, p); upd(); },
    type(d) { if (d.v === 'fx') { const { str, cur, acc, date, note } = m; s.close(); return fxSheet(null, { str, acc, date, note, ...(str && { cur }) }); } m.type = d.v; m.cat = d.v === 'in' ? 'inone' : 'none'; m.split = false; parts.length = 0; s.draw(); }, pk(d) { m.kind = d.v; s.draw(); }, dir(d) { m.dir = d.v; s.draw(); }, cat(d) { m.cat = d.v; s.box.querySelectorAll('[data-a=cat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === d.v)); },
    set(k, v, el) { if (k === 'str') { m.str = v; upd(); } else if (k[1] === '.') parts[el.dataset.i][k.slice(2)] = v; else { m[k] = v; if (['split', 'cur', 'date'].includes(k)) s.draw(); } },
    async save() {
      const r = res(); if (!r.ok) throw Error('ໃສ່ຈຳນວນເງິນກ່ອນ'); if (!m.date) throw Error('ເລືອກວັນທີກ່ອນ');
      const b = { ...(t || {}), type: m.type, cur: m.cur, acc: m.acc, date: m.date, time: t?.time || '', at: t?.at || Date.now(), chk: undefined };
      if (m.type === 'save') { b.to = m.to; b.back = !!m.back; } if (m.type === 'pass') { b.kind = m.kind; b.dir = m.kind === 'cust' ? 'in' : m.dir; }
      const L = m.split ? r.parts.map((p, i) => ({ ...b, id: uid(), at: b.at + i, amount: p, cat: parts[i].cat, note: parts[i].note.trim() })) : [{ ...b, id: t?.id || uid(), amount: r.total, cat: ['in', 'out'].includes(m.type) ? m.cat : undefined, note: m.note.trim() }];
      if (t && t.raw === t.amount) L[0].raw = r.total;
      await putMany('tx', L); if (!t) await setMeta('lastAcc', m.acc); if (init.rec) await put('rec', { ...get('rec', init.rec), last: today().slice(0, 7) });
      s.close(); toast(L.length > 1 ? `ບັນທຶກ ${L.length} ລາຍການແລ້ວ` : 'ບັນທຶກແລ້ວ');
    }, async del() { await trash(t); s.close(); }
  });
  if (!t && !init.amount) s.box.querySelector('.amt').focus({ preventScroll: true });   // ເປີດ keyboard ທັນທີ
}

// ແລກເງິນ: tx ອັນດຽວ, ສອງຝັ່ງ (g = ໃຫ້, r = ໄດ້, x = ເລດເຕັມກ່ອນປັດ). ໃສ່ຈຳນວນ ແລະ ເລດ → ຄິດຍອດທີ່ໄດ້ໃຫ້; ແກ້ຍອດທີ່ໄດ້ → ຄິດເລດຄືນ
const rateStr = t => fmt(t.rate || rateOf(t.cur, t.amount, t.toCur, t.toAmount), 'USD');
const rateLab = (a, b) => { const [x, y] = fxPair(a, b), S1 = { LAK: '₭', THB: '฿', USD: '$' }; return `ເລດ (1 ${S1[x]} = ? ${S1[y]})`; };
function fxSheet(t, init = {}) {
  const L = live().filter(x => x.type === 'fx').sort((a, b) => (b.at || 0) - (a.at || 0)), la = S.meta.lastAcc || 'bcel', gc = init.cur || L[0]?.cur || 'LAK', same = L[0]?.cur === gc ? L[0] : null;
  const m = t ? { g: { str: editable(t.amount, t.cur), cur: t.cur, acc: t.acc }, r: { str: editable(t.toAmount, t.toCur), cur: t.toCur, acc: t.toAcc }, rate: rateStr(t), x: t.rate || rateOf(t.cur, t.amount, t.toCur, t.toAmount), date: t.date, note: t.note || '' }
    : { g: { str: init.str || '', cur: gc, acc: init.acc || same?.acc || la }, r: { str: '', cur: same?.toCur || (gc === 'LAK' ? 'THB' : 'LAK'), acc: same?.toAcc || la }, rate: '', date: init.date || today(), note: init.note || '' };
  const val = x => { const r = evalExpr(x.str, x.cur); return r.ok ? r.total : 0; }, rt = () => m.x || parseRate(m.rate, fxPair(m.g.cur, m.r.cur)[1]) || 0, box = k => s.box.querySelector(`[data-m="${k}"]`);
  const M = (n, c) => money(n, c) + (c === 'LAK' ? ' ₭' : '');
  const view = () => { const a = val(m.g), b = val(m.r); return a && b ? `<span class="n">${M(a, m.g.cur)}</span> → <b class="n">${M(b, m.r.cur)}</b><br><span class="sm mut n">${rateText(m.g.cur, a, m.r.cur, b, rt())}</span>` : '<span class="sm mut">ໃສ່ຈຳນວນ ແລະ ເລດ, ຍອດທີ່ໄດ້ຄິດໃຫ້ເອງ</span>'; };
  const calc = () => { const v = applyRate(m.g.cur, val(m.g), m.r.cur, rt()); if (v) m.r.str = editable(v, m.r.cur); };
  const lastRate = () => { const x = L.find(x => fxPair(x.cur, x.toCur).join() === fxPair(m.g.cur, m.r.cur).join()); return x ? 'ເທື່ອກ່ອນ ' + rateStr(x) : ''; };
  const part = (k, lab) => `<div class="card stack">${field(lab, inp(k + '.str', m[k].str, 'inputmode="decimal" placeholder="0" autocomplete="off"'))}<div class="two">${field('ສະກຸນ', sel(k + '.cur', curName, m[k].cur))}${field('ບັນຊີ / ເງິນສົດ', sel(k + '.acc', accs(), m[k].acc))}</div></div>`;
  const s = sheet(t ? 'ແກ້ໄຂແລກເງິນ' : 'ແລກເງິນ', () => `${part('g', 'ໃຫ້')}<div class="two" style="align-items:end">${field(rateLab(m.g.cur, m.r.cur), inp('rate', m.rate, `inputmode="decimal" placeholder="${lastRate()}" autocomplete="off"`))}<button class="btn sec" data-a="swap">⇅ ສະລັບ</button></div>${part('r', 'ໄດ້')}<div class="r" id="fxv">${view()}</div><div class="two">${field('ວັນທີ', inp('date', m.date, 'type="date"'))}${field('ລາຍລະອຽດ', inp('note', m.note, 'placeholder="ບໍ່ບັງຄັບ"'))}</div><button class="btn" data-a="save">ບັນທຶກ</button>${t ? '<button class="btn bad" data-a="del">ລຶບ</button>' : ''}`, {
    set(k, v) {
      const [p, f] = k.split('.');
      if (f === 'cur') { const o = m[p === 'g' ? 'r' : 'g'], was = m[p].cur, pair = fxPair(m.g.cur, m.r.cur).join(); m[p].cur = v; if (o.cur === v) o.cur = was; if (fxPair(m.g.cur, m.r.cur).join() !== pair) { m.rate = m.r.str = ''; m.x = 0; } else calc(); s.draw(); return; }
      if (f) m[p][f] = v; else m[k] = v;
      if (k === 'rate') m.x = 0;
      if (k === 'g.str' || k === 'rate') { calc(); box('r.str').value = m.r.str; } else if (k === 'r.str') { const x = rateOf(m.g.cur, val(m.g), m.r.cur, val(m.r)); if (x) { m.x = x; m.rate = fmt(x, 'USD'); box('rate').value = m.rate; } }
      s.box.querySelector('#fxv').innerHTML = view();
    },
    swap() { [m.g, m.r] = [m.r, m.g]; s.draw(); },
    async save() {
      const a = val(m.g), b = val(m.r); if (!(a > 0) || !(b > 0)) throw Error('ໃສ່ຈຳນວນ ແລະ ເລດກ່ອນ'); if (m.g.cur === m.r.cur) throw Error('ສອງສະກຸນຕ້ອງຕ່າງກັນ'); if (!m.date) throw Error('ເລືອກວັນທີກ່ອນ');
      await put('tx', { ...(t || { id: uid(), at: Date.now(), time: '' }), type: 'fx', cur: m.g.cur, amount: a, acc: m.g.acc, toCur: m.r.cur, toAmount: b, toAcc: m.r.acc, rate: rt(), date: m.date, note: m.note.trim() }); s.close(); toast('ບັນທຶກແລ້ວ');
    }, async del() { await trash(t); s.close(); }
  });
  if (!t) box('g.str').focus({ preventScroll: true });
}

/* ---------- ສະລິບ ---------- */
const guess = [[/ນ້ຳມັນ|petrol|ptt|fuel/i, 'fuel'], [/ນ້ຳໝາກ|ກາເຟ|ຊາ|ເບຍ|cafe|coffee|tea/i, 'drink'], [/ນ້ຳປະປາ|ນ້ຳດື່ມ/, 'water'], [/golf|ກອລ໌ຟ/i, 'golf'], [/ອາຫານ|ເຝີ|ເຂົ້າ|ຊີ້ນ|ປິ້ງ|ຕຳ|food|restaurant|kitchen/i, 'food'], [/ຢາ|clinic|ຄລີນິກ|hospital|ໂຮງໝໍ/i, 'health']];
function guessCat(note) { let b = null, sc = .75; if (note) for (const t of live()) if (t.type === 'out' && t.cat && t.cat !== 'none' && t.note) { const x = similar(t.note, note); if (x > sc) { sc = x; b = t.cat; } } return b || guess.find(([r]) => r.test(note))?.[1] || 'none'; }
const allKnown = () => [...S.tx, ...S.carry.flatMap(c => (c.settles || []).filter(x => x.raw).map(x => ({ ...x, cur: c.cur, amount: x.amount })))];
function setLot(it, useCoupon) { const r = get('rule', it.rule) || lotRules()[0]; it.rule = r?.id; if (it.kind === 'bill') return; if (!r) { it.lot = null; return; } const rate = rateOn(r, it.date); it.cp = useCoupon ?? (rate.coupon > 0); it.lot = { ...fromPaid(it.raw, rate, it.cp), draw: it.draw, est: true }; }
function prep(it) {
  Object.assign(it, { id: undefined, key: uid(), acc: it.acc || (it.app === 'jdb' ? 'jdb' : 'bcel'), cat: 'none', act: '' }); it.miss = !it.date; it.date ||= today(); it.time ||= '';
  if (it.kind !== 'bill') fixName(S.meta.learn, it);
  const hit = it.kind === 'bill' ? null : matchRule(it) || (it.fixed ? matchRule({ ...it, name: it.ocr }) : null), r = hit?.rule, p = r || it.fee || it.kind === 'bill' ? null : suggest(S.meta.learn, it);
  if (it.kind === 'bill') it.act = 'lottery'; else if (it.fee) { it.act = 'out'; it.cat = 'fee'; }
  else if (r) { it.act = r.action; it.cat = r.cat || it.cat; it.rule = r.action === 'lottery' ? r.id : undefined; it.why = hit.sure ? '' : 'ຢືນຢັນ'; it.by = r.label || r.names; if (r.action === 'customer' && it.dir === 'out') { it.act = ''; } }
  else if (p) { it.act = p.act; const c = p.cat && get('cat', p.cat); if (c && !c.off) it.cat = p.cat; it.known = true; if (!['in', 'out'].includes(p.act)) it.why = 'ເຄີຍເລືອກແບບນີ້'; }   // ບໍ່ນັບເຂົ້າຍອດ → ໃຫ້ຢືນຢັນ
  else if (it.dir === 'out' && (/ຫວຍ/.test(it.name) || (it.draw && it.name))) { it.act = 'lottery'; it.why = 'ຢືນຢັນ'; }
  else if (it.dir === 'in' && /ຫວຍ|ເລກ|huay|lott/i.test(it.memo || '')) { it.act = 'customer'; it.why = 'ຢືນຢັນ'; }
  else if (it.dir === 'out' && it.name) { it.act = 'out'; it.cat = guessCat(it.note); }
  if (it.act === 'in' && it.cat === 'none') it.cat = 'inone';
  if (it.cut) { it.warn ||= it.miss ? 'ຖືກຂອບຮູບຕັດ, ບໍ່ເຫັນວັນທີ' : 'ຖືກຂອບຮູບຕັດ, ອ່ານໄດ້ບໍ່ຄົບ'; if (it.miss) it.act = 'skip'; }   // ບໍ່ຮູ້ວັນທີ → ບໍ່ບັນທຶກ ນອກຈາກຜູ້ໃຊ້ເລືອກ
  if (it.act === 'lottery') setLot(it);
  return it;
}
function markDups(items) {
  const used = new Set();
  items.forEach(it => { const c = cutDup(it, [...items, ...allKnown()]); if (c) { it.dup = 'same'; it.dupT = null; return; } const d = findDup(it, allKnown(), used); it.dup = d?.kind; it.dupT = d?.t;
    if (d?.kind === 'maybe' && d.t.type === 'fx') { const t = d.t, inn = it.dir === 'in'; used.add(t.id); it.merge = true; it.act = 'fx'; it.why = ''; it.acc = inn ? t.toAcc : t.acc; it.fx = { rate: rateStr(t), x: t.rate || rateOf(t.cur, t.amount, t.toCur, t.toAmount), ...(inn ? { str: editable(t.amount, t.cur), cur: t.cur, acc: t.acc } : { str: editable(t.toAmount, t.toCur), cur: t.toCur, acc: t.toAcc }) }; if (t.note) it.note = t.note; }
    else if (d?.kind === 'maybe') { used.add(d.t.id); it.merge = true; if (it.act !== 'lottery') { if (!it.act || (it.act === d.t.type && it.cat === 'none')) { it.act = d.t.type; it.cat = d.t.cat; } if (!it.name && d.t.note) it.note = d.t.note; } }
    if (d?.t.lot && it.lot && (d.pair || d.kind === 'ask')) used.add(d.t.id);
    if (d?.kind === 'same' && it.lot && d.t.lot) sameSale(it); });
  pairBatch(items);
}
const mins = t => { const [h, m, s] = (t || '0:0').split(':').map(Number); return h * 60 + m + (s || 0) / 60; };
function slipSheet() {
  let busy = '';
  const go = async (jobs) => {
    const items = [], bad = []; let n = 0;
    for (const j of jobs) { busy = `ກຳລັງອ່ານ ${++n} / ${jobs.length}${self.Tesseract ? '' : ' (ເທື່ອທຳອິດໂຫຼດຕົວອ່ານປະມານ 10 MB)'}`; s.draw();
      try { const L = parseSlip(await j.read()); if (!L.length) bad.push(j.name); const src = j.blob?.type.startsWith('image/') ? URL.createObjectURL(j.blob) : ''; L.forEach(it => items.push({ ...it, src, img: n })); } catch (e) { console.error(e); bad.push(`${j.name}: ${e.message}`); } }
    busy = ''; if (!items.length) { if (jobs[0].blob) s.close(); else s.draw(); throw Error(bad.length ? (bad[0].includes(':') ? bad[0].split(': ').pop() : 'ບໍ່ພົບຈຳນວນເງິນໃນຮູບນີ້. ລອງຮູບທີ່ຊັດກວ່າ ຫຼື ຈົດດ້ວຍມື') : 'ບໍ່ມີໄຟລ໌'); }
    s.close(); reviewSheet(markFees(items).map(prep), bad);
  };
  const files = list => go([...list].map(f => ({ name: f.name || 'ຮູບ', blob: f, read: () => f.type === 'application/pdf' ? readPdf(f) : readImage(f) })));
  const s = sheet('ອ່ານສະລິບ', () => busy ? `<p class="busy"><span class="spin"></span>${busy}</p>` : `${field('ວາງຂໍ້ຄວາມຈາກທະນາຄານ', '<textarea id="paste"></textarea>')}<button class="btn" data-a="paste">ອ່ານຂໍ້ຄວາມ</button><p class="mut sm">ສຳລັບຮູບ ຫຼື PDF: ກົດປຸ່ມ ສະລິບ ທາງລຸ່ມຂອງໜ້າຫຼັກ. ຮູບບໍ່ອອກຈາກມືຖື ແລະ ບໍ່ຖືກເກັບໄວ້.</p>`,
    { set: (k, v, el) => files(el.files), paste: () => { const v = $('#paste').value; if (!v.trim()) throw Error('ວາງຂໍ້ຄວາມກ່ອນ'); return go([{ name: 'ຂໍ້ຄວາມ', read: async () => v }]); } });
  return { files };
}
function reviewSheet(items, bad = []) {
  markDups(items); let saving = false, openK = items.length === 1 && items[0].act !== 'skip' && items[0].act ? items[0].key : '';
  const carr = () => openList(['minus', 'plus']), find = k => items.find(i => i.key === k);
  // ເລດ + ຍອດໃນສະລິບ → ຍອດອີກຝັ່ງ; ແກ້ຍອດອີກຝັ່ງ → ຄິດເລດຄືນ
  const fxCalc = it => { const v = applyRate(it.cur, it.raw, it.fx.cur, it.fx.x || parseRate(it.fx.rate, fxPair(it.cur, it.fx.cur)[1])); if (v) it.fx.str = editable(v, it.fx.cur); };
  const card = it => {
    const dup = it.dup === 'same', ed = openK === it.key, L = it.lot;
    if (dup) return `<div class="card mut"><span class="tag">ມີແລ້ວ</span> <span class="n">${it.dir === 'in' ? '+' : '−'}${money(it.raw, it.cur)}</span> · ${esc(it.note)} · ${dmy(it.date).slice(0, 5)} ${it.time.slice(0, 5)} <button class="btn txt" data-a="force" data-k="${it.key}">ບໍ່ຊ້ຳ, ເອົາເຂົ້າ</button></div>`;
    if (it.dup === 'ask') { const o = it.dupT || it.dupI, d = Math.round(Math.abs(mins(o.time) - mins(it.time))); return `<div class="card warn stack"><div><b>ການຂາຍຫວຍດຽວກັນບໍ່?</b><div class="sm">ວັນທີ ແລະ ຍອດຈ່າຍ <b class="n">${money(it.raw, it.cur)}</b> ຄືກັນ, ແຕ່ເວລາຫ່າງກັນ ${d < 60 ? `${d} ນາທີ` : `${Math.floor(d / 60)} ຊົ່ວໂມງ ${d % 60} ນາທີ`}</div><div class="sm mut">ອັນນີ້ (${it.kind === 'bill' ? 'ບິນ' : 'ສະລິບ'}): ${it.time.slice(0, 5)}${it.lot?.draw ? ` · ງວດ ${esc(it.lot.draw)}` : ''}<br>${it.dupT ? 'ບັນທຶກແລ້ວ' : 'ອີກຮູບ'}: ${o.time.slice(0, 5)}${o.lot?.draw ? ` · ງວດ ${esc(o.lot.draw)}` : ''} · ${esc(o.note)}</div></div><div class="two"><button class="btn sec" data-a="one" data-k="${it.key}">ອັນດຽວກັນ</button><button class="btn sec" data-a="two" data-k="${it.key}">ຄົນລະອັນ</button></div></div>`; }
    const skip = it.act === 'skip', box = `<input type="checkbox" data-m="on" data-k="${it.key}"${it.act && !skip ? ' checked' : ''}${it.act ? '' : ' disabled'} aria-label="ບັນທຶກລາຍການນີ້">`, amtH = `<b class="n ${it.dir === 'in' ? 'cin' : 'cout'}">${it.dir === 'in' ? '+' : it.dir ? '−' : ''}${money(it.raw, it.cur)}</b>`;
    if (!ed && it.act) return `<div class="card pickrow ${skip ? 'off' : ''}">${box}<button class="g" data-a="ed" data-k="${it.key}"><span class="ln"><b class="t">${esc(it.note) || 'ບໍ່ມີລາຍລະອຽດ'}</b>${amtH}</span><span class="sm mut">${dmy(it.date).slice(0, 5)} · ${ACTIONS[it.act]}${(it.act === 'out' || it.act === 'in') && !['none', 'inone'].includes(it.cat) ? ' · ' + esc(nameOf('cat', it.cat)) : ''}${it.act === 'lottery' && L ? ` <b class="cin n">+${fmt(L.full - it.raw)}</b>` : ''}${it.act === 'fx' ? ` ${it.dir === 'in' ? '←' : '→'} <b class="n">${money(parseNum(it.fx.str, it.fx.cur) || 0, it.fx.cur)}${it.fx.cur === 'LAK' ? ' ₭' : ''}</b>` : ''}</span>
      ${it.warn || it.miss || it.why || it.dup || it.known || it.fixed || (it.act === 'lottery' && L?.est) ? `<span class="tags">${it.warn || it.miss ? '<span class="tag b">ກວດຕົວເລກ/ວັນທີ</span>' : ''}${it.why ? '<span class="tag w">ແມ່ນບໍ່?</span>' : ''}${it.known || it.fixed ? '<span class="tag">ຈື່ໄດ້</span>' : ''}${it.dup === 'maybe' && it.merge ? '<span class="tag">ແທນອັນເກົ່າ</span>' : ''}${it.dup === 'upd' ? '<span class="tag g">ປ່ຽນເປັນຍອດຈິງ</span>' : ''}${it.act === 'lottery' && L?.est ? '<span class="tag w">ປະເມີນ</span>' : ''}</span>` : ''}</button></div>`;
    if (!it.act && !ed) return `<div class="card warn"><button class="ln" style="width:100%;text-align:left" data-a="ed" data-k="${it.key}"><span class="g"><b class="t">${esc(it.note) || 'ບໍ່ມີລາຍລະອຽດ'}</b><span class="sm mut">${dmy(it.date).slice(0, 5)} ${it.time.slice(0, 5)} · ແມ່ນຫຍັງ?</span></span>${amtH}</button><div class="chips" style="margin-top:8px">${(it.dir === 'in' ? [['in', 'ລາຍຮັບ'], ['customer', 'ຄ່າຫວຍ'], ['skip', 'ໂອນເອງ']] : [['out', 'ລາຍຈ່າຍ'], ...(carr().length ? [['carry', 'ຕັດຍອດຍົກ']] : []), ['skip', 'ໂອນເອງ']]).map(([k, n]) => `<button class="chip" data-a="as" data-k="${it.key}" data-v="${k}">${n}</button>`).join('')}<button class="chip" data-a="ed" data-k="${it.key}">ອື່ນ…</button></div></div>`;
    return `<div class="card stack ${!it.act ? 'warn' : ''}"><div style="display:flex;gap:12px">${it.src ? `<button data-a="pic" data-k="${it.key}" aria-label="ເບິ່ງຮູບ"><img class="thumb" src="${it.src}" alt=""></button>` : ''}<div style="flex:1;min-width:0"><b class="n ${it.dir === 'in' ? 'cin' : 'cout'}" style="font-size:20px">${it.dir === 'in' ? '+' : it.dir ? '−' : ''}${money(it.raw, it.cur)}</b><div style="overflow-wrap:anywhere">${esc(it.note) || '<span class="mut">ບໍ່ມີລາຍລະອຽດ</span>'}</div><div class="sm mut">${dmy(it.date)} ${it.time.slice(0, 5)}</div></div><button class="cn" data-a="ed" data-k="${it.key}" style="color:var(--navy);min-height:44px;min-width:44px;align-self:start;font-weight:600">ພັບ</button></div>
    ${it.warn || it.miss || it.why || it.dup === 'upd' ? `<div class="chips">${it.warn ? `<span class="tag b" style="white-space:normal">${it.warn}</span>` : ''}${it.miss ? '<span class="tag b">ອ່ານວັນທີບໍ່ອອກ, ໃຊ້ມື້ນີ້</span>' : ''}${it.why ? `<span class="tag w">${it.why}: ແມ່ນບໍ່?</span>` : ''}${it.dup === 'upd' ? '<span class="tag g">ປ່ຽນຍອດປະເມີນເປັນຍອດຈິງ</span>' : ''}</div>` : ''}
    ${it.dup === 'maybe' ? `<label class="ck sm"><input type="checkbox" data-m="merge" data-k="${it.key}"${it.merge ? ' checked' : ''}><span>ແທນລາຍການເກົ່າ: ${esc(titleOf(it.dupT))} <span class="n">${money(it.dupT.amount, it.dupT.cur)}</span> (ວັນດຽວກັນ, ໜ້າຈະແມ່ນອັນດຽວກັນ)</span></label>` : ''}
    ${ed ? `<div class="two">${field('ຈຳນວນ', `<input data-m="raw" data-k="${it.key}" inputmode="decimal" value="${editable(it.raw, it.cur)}">`)}${field('ເງິນ', `<select data-m="dir" data-k="${it.key}">${opts([['', 'ເລືອກ'], ['in', 'ເຂົ້າ'], ['out', 'ອອກ']], it.dir)}</select>`)}${field('ວັນທີ', `<input type="date" data-m="date" data-k="${it.key}" value="${it.date}">`)}${field('ບັນຊີ', `<select data-m="acc" data-k="${it.key}">${opts(accs(), it.acc)}</select>`)}</div>${field('ລາຍລະອຽດ', `<input data-m="note" data-k="${it.key}" value="${esc(it.note)}">`)}` : ''}
    <select data-m="act" data-k="${it.key}" aria-label="ບັນທຶກເປັນ">${opts([['', 'ເລືອກວ່າຈະບັນທຶກເປັນຫຍັງ'], ...Object.entries(ACTIONS).filter(([k]) => k !== 'carry' || carr().length)], it.act)}</select>
    ${it.act === 'out' || it.act === 'in' ? `<select data-m="cat" data-k="${it.key}" aria-label="ໝວດ">${opts(cats(it.act), it.cat)}</select>` : ''}
    ${it.act === 'lottery' ? (L ? `${it.kind !== 'bill' ? `${lotRules().length > 1 ? `<select data-m="rule" data-k="${it.key}">${opts(lotRules().map(r => [r.id, r.label || r.names]), it.rule)}</select>` : ''}<label class="ck"><input type="checkbox" data-m="cp" data-k="${it.key}"${it.cp ? ' checked' : ''}>ມີຄູປອງ</label>` : ''}<div class="sm">ຍອດເຕັມ <span class="n">${fmt(L.full)}</span> − ສ່ວນຫຼຸດ <span class="n">${fmt(L.disc)}</span>${L.coupon ? ` − ຄູປອງ <span class="n">${fmt(L.coupon)}</span>` : ''}</div>${it.kind === 'bill' ? `<div class="two">${field('ຍອດເຕັມ', `<input data-m="full" data-k="${it.key}" inputmode="decimal" value="${editable(L.full)}">`)}${field('ຈ່າຍຕົວຈິງ', `<input data-m="raw" data-k="${it.key}" inputmode="decimal" value="${editable(it.raw)}">`)}</div>` : ''}<div>ລາຍຮັບ <b class="n cin">+${fmt(L.full - it.raw)}</b> ${L.est ? '<span class="tag w">ປະເມີນ</span>' : '<span class="tag g">ຈາກບິນ</span>'}</div>` : '<button class="btn sec" data-a="rules">ຕັ້ງ % ບໍລິສັດຫວຍກ່ອນ</button>') : ''}
    ${it.act === 'margin' ? field('ສ່ວນຕ່າງທີ່ໄດ້', `<input data-m="margin" data-k="${it.key}" inputmode="decimal" value="${editable(it.margin, it.cur)}">`) : ''}
    ${it.act === 'carry' ? `<select data-m="carry" data-k="${it.key}">${opts([['', 'ເລືອກຍອດຍົກ'], ...carr().filter(c => c.cur === it.cur).map(c => [c.id, `${c.name} (ຄ້າງ ${money(rest(c), c.cur)})`])], it.carry || '')}</select>` : ''}
    ${it.act === 'fx' ? `<div class="two">${field(rateLab(it.cur, it.fx.cur), `<input data-m="fx.rate" data-k="${it.key}" inputmode="decimal" value="${esc(it.fx.rate)}">`)}${field(it.dir === 'in' ? 'ໃຫ້ໄປ' : 'ໄດ້ມາ', `<input data-m="fx.str" data-k="${it.key}" inputmode="decimal" placeholder="0" value="${esc(it.fx.str)}">`)}${field('ສະກຸນ', `<select data-m="fx.cur" data-k="${it.key}">${opts(curName.filter(([c]) => c !== it.cur), it.fx.cur)}</select>`)}${field('ບັນຊີ / ເງິນສົດ', `<select data-m="fx.acc" data-k="${it.key}">${opts(accs(), it.fx.acc)}</select>`)}</div>` : ''}
    ${it.act === 'save' ? `<select data-m="to" data-k="${it.key}">${opts(accs(true), it.to)}</select>` : ''}
    ${it.act === 'customer' && openList(['cust']).length ? `<select data-m="debt" data-k="${it.key}">${opts([['', 'ບໍ່ຕັດໜີ້ຄ້າງ'], ...openList(['cust']).map(c => [c.id, `ຕັດໜີ້ ${c.name} (${money(rest(c), c.cur)})`])], it.debt || '')}</select>` : ''}
    ${it.name && it.act && !it.by && !it.fee && !['carry', 'margin', 'fx'].includes(it.act) && it.kind !== 'bill' ? `<label class="ck sm"><input type="checkbox" data-m="keep" data-k="${it.key}"${it.keep ? ' checked' : ''}><span>ຈື່ໄວ້: ${esc(it.name)} → ${ACTIONS[it.act]}</span></label>` : ''}</div>`;
  };
  const s = sheet('ກວດກ່ອນບັນທຶກ', () => { const L = items.filter(i => i.dup !== 'same'), okN = L.filter(i => i.act && i.dup !== 'ask').length, rec = L.filter(i => i.act && i.act !== 'skip' && i.dup !== 'ask').length, link = items.some(i => i.link && i.dup === 'same'); return `${bad.length ? `<p class="card warn sm">ອ່ານບໍ່ໄດ້: ${esc(bad.join(', '))}</p>` : ''}${items.map(card).join('')}<div class="foot">${okN < L.length ? `<p class="sm cpass" style="margin:0 0 6px">ຍັງມີ ${L.length - okN} ລາຍການທີ່ຕ້ອງເລືອກ</p>` : ''}<button class="btn" data-a="save"${okN || link ? '' : ' disabled'}>${link && !rec ? 'ຢືນຢັນ' : rec || !okN ? `ບັນທຶກ ${rec} ລາຍການ` : 'ບໍ່ບັນທຶກທັງໝົດ'}</button></div>`; }, {
    keep: true, closed() { new Set(items.map(i => i.src).filter(Boolean)).forEach(u => URL.revokeObjectURL(u)); },
    ed(d) { openK = openK === d.k ? '' : d.k; s.draw(); }, force(d) { const it = find(d.k); if (it.dupI) it.dupI.slip = undefined; Object.assign(it, { dup: '', link: '', dupI: null, ok: true }); s.draw(); },
    one(d) { sameSale(find(d.k)); s.draw(); }, two(d) { Object.assign(find(d.k), { dup: '', dupT: null, dupI: null, ok: true }); s.draw(); },
    pic(d) { sheet('ຮູບສະລິບ', () => `<img class="full" src="${find(d.k).src}" alt="ສະລິບ">`); },
    as(d) { const it = find(d.k); s.on.set('act', d.v, { dataset: { k: d.k } }); openK = ['skip', 'customer'].includes(d.v) && !(d.v === 'customer' && openList(['cust']).length) ? '' : it.key; s.draw(); },
    set(k, v, el) {
      const it = find(el.dataset.k);
      if (k.startsWith('fx.')) { it.fx[k.slice(3)] = v; const put1 = (f, x) => { s.box.querySelector(`[data-m="fx.${f}"][data-k="${it.key}"]`).value = it.fx[f] = x; };
        if (k === 'fx.rate') { it.fx.x = 0; fxCalc(it); put1('str', it.fx.str); } else if (k === 'fx.str') { const x = rateOf(it.cur, it.raw, it.fx.cur, parseNum(v, it.fx.cur)); if (x) { it.fx.x = x; put1('rate', fmt(x, 'USD')); } } else { if (k === 'fx.cur') { it.fx.str = it.fx.rate = ''; it.fx.x = 0; } s.draw(); } return; }
      if (k === 'on') { if (v) it.act = it.was || (it.dir === 'in' ? 'in' : 'out'); else { it.was = it.act; it.act = 'skip'; } it.why = ''; if (it.act === 'in' && it.cat === 'none') it.cat = 'inone'; s.draw(); return; }
      if (k === 'raw' || k === 'full' || k === 'margin') { const n = parseNum(v, it.cur) || 0; if (k === 'full') it.lot.full = n; else it[k] = n; if (it.kind === 'bill' && it.act === 'lottery') { it.lot.paid = it.raw; it.lot.disc = it.lot.full - it.raw - it.lot.coupon; it.warn = ''; } else if (it.act === 'lottery') setLot(it, it.cp); else if (it.act === 'fx') fxCalc(it); el.onblur = () => s.box.contains(el) && s.draw(); return; }
      if (k === 'note') { it.note = v; it.typed = true; return; }
      if (k === 'act' || k === 'cat') it.known = false;
      it[k] = v; if (k === 'act') { it.why = ''; it.by = ''; if (v === 'lottery' && it.kind !== 'bill') { setLot(it); if (!it.dup && !it.ok) { const o = findDup(it, S.tx); if (o?.t.lot && it.lot) Object.assign(it, { dup: 'ask', dupT: o.t }); else pairBatch(items); } } if (v !== 'lottery' && it.kind !== 'bill') it.lot = undefined; if (v === 'in') it.cat = 'inone'; if (v === 'out') it.cat = guessCat(it.note); if (v === 'save') it.to = accs(true)[0]?.[0]; if (v === 'fx') it.fx ||= { str: '', rate: '', cur: it.cur === 'LAK' ? 'THB' : 'LAK', acc: it.acc }; if (v === 'carry') it.carry = carr().find(c => c.cur === it.cur && (it.dir === 'in' ? c.kind === 'plus' : c.kind === 'minus'))?.id || ''; }
      if (k === 'rule' || k === 'cp') setLot(it, k === 'cp' ? v : it.cp); if (k === 'date') { it.miss = false; if (it.act === 'lottery') setLot(it, it.cp); }
      s.draw();
    },
    async save() { if (saving) return; saving = true; try { await saveAll(); } finally { saving = false; } }
  });
  async function saveAll() {
      if (items.some(i => i.dup === 'ask')) throw Error('ຕອບກ່ອນວ່າບິນຫວຍແມ່ນອັນດຽວກັນບໍ່');
      let L = items.filter(i => i.dup !== 'same' && i.act && !(i.cut && i.miss && i.act === 'skip'));
      for (const it of L) { if (!(it.raw > 0)) throw Error(`ໃສ່ຈຳນວນຂອງ "${it.note || dmy(it.date)}" ກ່ອນ`); if (it.act === 'lottery' && !(it.lot?.full > it.raw)) throw Error('ຍອດເຕັມຂອງບິນຫວຍຕ້ອງຫຼາຍກວ່າຈ່າຍຕົວຈິງ'); if (it.act === 'margin' && !(it.margin > 0)) throw Error('ໃສ່ສ່ວນຕ່າງທີ່ໄດ້ກ່ອນ'); if (it.act === 'fx') { const x = fxSides(it); if (!(x.amount > 0 && x.toAmount > 0) || x.cur === x.toCur) throw Error('ແລກເງິນ: ໃສ່ເລດ ຫຼື ຈຳນວນຂອງອີກຝັ່ງກ່ອນ'); } if (it.act === 'carry' && !it.carry) throw Error('ເລືອກຍອດຍົກທີ່ຈະຕັດກ່ອນ'); if (it.act === 'carry' && it.raw > rest(get('carry', it.carry))) throw Error('ຈຳນວນໃນສະລິບຫຼາຍກວ່າຍອດທີ່ຍັງຄ້າງ'); }
      // ສະລິບສອງຝັ່ງຂອງການແລກດຽວກັນ → ເກັບອັນດຽວ
      L = L.filter((it, i) => it.act !== 'fx' || !L.slice(0, i).some(o => o.act === 'fx' && (o.dir === 'in') !== (it.dir === 'in') && o.date === it.date && ['cur', 'amount', 'toCur', 'toAmount'].every(k => fxSides(o)[k] === fxSides(it)[k])));
      L.forEach(it => { const n = nameFrom(it); if (n) it.renamed = it.name = n; });
      const p = slipPlan(L, items); await writeAll(p.puts, p.dels);   // ທັງຊຸດໃນເທື່ອດຽວ: ສຳເລັດໝົດ ຫຼື ບໍ່ບັນທຶກເລີຍ
      try { await setMeta('learn', study(S.meta.learn, L, Date.now())); } catch (e) { console.error(e); }   // ຮຽນບໍ່ສຳເລັດ ບໍ່ໃຫ້ກະທົບລາຍການທີ່ບັນທຶກແລ້ວ
      const left = items.filter(i => i.dup !== 'same' && !i.act); items.splice(0, items.length, ...left);
      const nr = L.filter(i => i.act !== 'skip').length; toast(nr ? `ບັນທຶກ ${nr} ລາຍການແລ້ວ` : 'ຮັບຮູ້ແລ້ວ, ບໍ່ໄດ້ບັນທຶກ'); if (left.length) s.draw(); else s.close();
  }
}

/* ---------- ຕັ້ງຄ່າ ---------- */
function settings() {
  const li = (a, n, d = '') => `<button class="row" data-a="${a}"><span class="g">${n}</span><span class="mut sm">${d}</span></button>`, lm = limitAt(S.meta.limits, 'LAK', today().slice(0, 7));
  const s = sheet('ຕັ້ງຄ່າ', () => `<div class="list">${li('budget', 'ເງິນໃຊ້ໄດ້ຕໍ່ມື້', lm.mode === 'manual' ? fmt(lm.amount) : 'ອັດຕະໂນມັດ')}${li('goal', 'ເປົ້າໝາຍອອມ')}${li('recs', 'ລາຍການປະຈຳເດືອນ', S.rec.length || '')}${li('rules', 'ກົດບັນຊີ ແລະ % ຫວຍ', S.rule.length || '')}${li('learned', 'ສິ່ງທີ່ຮຽນຈາກສະລິບ', learnRows().length || '')}${li('catsEdit', 'ໝວດ')}${li('accEdit', 'ບັນຊີ')}</div>
  <h2>ຂໍ້ມູນ</h2><div class="list">${li('backup', 'Backup', S.meta.backup ? 'ລ່າສຸດ ' + new Date(S.meta.backup).toLocaleDateString('en-GB') : 'ຍັງບໍ່ເຄີຍ')}${li('slip', 'ອ່ານຂໍ້ຄວາມຈາກທະນາຄານ')}${li('restore', 'ນຳເຂົ້າ / ກູ້ຄືນ backup')}${li('export', 'ສົ່ງອອກ Excel ຫຼື PDF')}</div>
  <h2>ແອັບ</h2><div class="list">${S.meta.pin ? li('pinSet', 'ປ່ຽນ PIN') + (S.meta.face ? li('faceOff', 'ປິດ Face ID', 'ເປີດ') : faceOk() ? li('faceOn', 'ເປີດ Face ID') : '') + li('pinOff', 'ປິດ PIN') : li('pinSet', 'ຕັ້ງ PIN ເປີດແອັບ', 'ປິດ')}${li('ocr', 'ໂຫຼດຕົວອ່ານສະລິບໄວ້ໃຊ້ offline', '~10 MB')}${li('wipe', '<span class="cout">ລຶບຂໍ້ມູນທັງໝົດ</span>')}</div><p class="mut sm">ເວີຊັນ ${VERSION} · ຂໍ້ມູນຢູ່ໃນມືຖືເຄື່ອງນີ້ເທົ່ານັ້ນ</p>`);
  s.on.closed = () => {}; return s;
}
const redraw = () => sheets.forEach(s => s.draw());
const learnRows = () => { const L = S.meta.learn || {}; return [...Object.entries(L.names || {}).map(([k, x]) => ['names', k, x.to, `ອ່ານໄດ້: ${x.from}`]), ...Object.entries(L.picks || {}).filter(([, x]) => x.n >= NEED).map(([k, x]) => ['picks', k, x.name, `${x.dir === 'in' ? 'ເງິນເຂົ້າ' : 'ເງິນອອກ'} → ${ACTIONS[x.act]}${x.cat && x.cat !== 'inone' ? ' · ' + nameOf('cat', x.cat) : ''}`])]; };
function learnSheet() {
  const s = sheet('ສິ່ງທີ່ຮຽນຈາກສະລິບ', () => { const L = learnRows(); return `<p class="mut sm">ແກ້ຊື່ເທື່ອດຽວ ຫຼື ເລືອກປະເພດຄືກັນ ${NEED} ເທື່ອ ແອັບຈະເຮັດໃຫ້ເອງ. ບໍ່ຮຽນຈຳນວນເງິນ ຫຼື ວັນທີ.</p>${L.length ? `<div class="list">${L.map(([t, k, a, b]) => `<div class="row"><span class="g"><b class="t">${esc(a)}</b><span class="t sm mut">${esc(b)}</span></span><button class="btn txt" style="width:auto" data-a="forget" data-v="${t}" data-k="${esc(k)}" aria-label="ລືມ ${esc(a)}">ລືມ</button></div>`).join('')}</div>` : '<p class="mut">ຍັງບໍ່ມີ.</p>'}`; }, {
    async forget(d) { const L = structuredClone(S.meta.learn); delete L[d.v][d.k]; await setMeta('learn', L); redraw(); }
  });
}
function rulesSheet() {
  const s = sheet('ກົດບັນຊີ ແລະ % ຫວຍ', () => `<p class="mut sm">ເມື່ອຊື່ ຫຼື ເລກບັນຊີໃນສະລິບກົງກັບກົດ ລະບົບຈະເລືອກໃຫ້ເອງ.</p>${S.rule.length ? `<div class="list">${S.rule.map(r => `<button class="row" data-a="one" data-id="${r.id}"><span class="g"><b class="t">${esc(r.label || r.names || r.accts)}</b><span class="t sm mut">${ACTIONS[r.action]}${r.action === 'lottery' ? ` ${rateOn(r, today()).disc}%${rateOn(r, today()).coupon ? ` + ຄູປອງ ${rateOn(r, today()).coupon}%` : ''}` : r.cat ? ' · ' + esc(nameOf('cat', r.cat)) : ''}${r.confirm ? ' · ຢືນຢັນກ່ອນ' : ''}</span></span></button>`).join('')}</div>` : ''}<div class="two"><button class="btn sec" data-a="one" data-v="lottery">+ ບໍລິສັດຫວຍ</button><button class="btn sec" data-a="one" data-v="skip">+ ບັນຊີ</button></div>`, { one(d) { ruleSheet(get('rule', d.id), d.v, () => s.draw()); } });
}
function ruleSheet(r, action, after) {
  const m = { names: '', accts: '', label: '', action, rates: [{ from: '', disc: '', coupon: '' }], ...structuredClone(r || {}) }; m.rates ||= [{ from: '', disc: '', coupon: '' }];
  const s = sheet(m.action === 'lottery' ? 'ບໍລິສັດຫວຍ' : 'ກົດບັນຊີ', () => `${field('ຊື່ໃນສະລິບ (ຫຼາຍຊື່ໃຫ້ຂັ້ນດ້ວຍ ,)', inp('names', m.names))}${field('ເລກບັນຊີ (ບໍ່ບັງຄັບ, ໃສ່ x ແທນເລກທີ່ປິດໄດ້)', inp('accts', m.accts))}${field('ໃຫ້ລະບົບເຮັດ', sel('action', Object.entries(ACTIONS).filter(([k]) => !['carry', 'margin', 'fx'].includes(k)), m.action))}
  ${m.action === 'in' || m.action === 'out' ? field('ໝວດ', sel('cat', cats(m.action), m.cat)) : ''}
  ${m.action === 'lottery' ? m.rates.map((x, i) => `<div class="card stack"><div class="two">${field('ສ່ວນຫຼຸດ %', `<input data-m="r.disc" data-i="${i}" inputmode="decimal" value="${esc(x.disc)}">`)}${field('ຄູປອງ %', `<input data-m="r.coupon" data-i="${i}" inputmode="decimal" value="${esc(x.coupon)}">`)}</div>${i || x.from ? field('ເລີ່ມໃຊ້ວັນທີ', `<input type="date" data-m="r.from" data-i="${i}" value="${x.from}">`) : ''}</div>`).join('') + '<button class="btn txt" data-a="rate">+ % ປ່ຽນໃໝ່ ເລີ່ມຈາກວັນທີ…</button>' : `<label class="ck"><input type="checkbox" data-m="confirm"${m.confirm ? ' checked' : ''}>ໃຫ້ຂ້ອຍຢືນຢັນທຸກເທື່ອ</label>`}
  <button class="btn" data-a="save">ບັນທຶກ</button>${r ? '<button class="btn bad" data-a="del">ລຶບກົດນີ້</button>' : ''}`, {
    set(k, v, el) { if (k.startsWith('r.')) { m.rates[el.dataset.i][k.slice(2)] = k === 'r.from' ? v : v.replace(',', '.'); return; } m[k] = v; if (k === 'action') { m.cat = v === 'in' ? 'inone' : v === 'out' ? 'none' : undefined; s.draw(); } },
    rate() { m.rates.push({ from: today(), disc: m.rates.at(-1).disc, coupon: m.rates.at(-1).coupon }); s.draw(); },
    async save() { if (!m.names.trim() && !m.accts.trim()) throw Error('ໃສ່ຊື່ ຫຼື ເລກບັນຊີກ່ອນ'); if (m.action === 'lottery') { m.rates = m.rates.map(x => ({ from: x.from, disc: +x.disc || 0, coupon: +x.coupon || 0 })); if (m.rates.some(x => x.disc <= 0 || x.disc >= 90 || x.coupon < 0 || x.coupon >= 90)) throw Error('ໃສ່ສ່ວນຫຼຸດ 1–89%'); } else delete m.rates; await put('rule', m); s.close(); after?.(); },
    async del() { await remove('rule', r.id); s.close(); after?.(); }
  });
}
function namesSheet(store, title, kinds) {
  let k = kinds?.[0][0]; const L = () => S[store].filter(x => !k || x.kind === k);
  const s = sheet(title, () => `${kinds ? seg('kd', kinds, k) : ''}<div class="list">${L().map(c => `<button class="row" data-a="ren" data-id="${c.id}"><span class="g">${esc(c.name)}${c.save ? ' <span class="tag">ອອມ</span>' : ''}</span>${c.off ? '<span class="tag">ເຊື່ອງ</span>' : ''}</button>`).join('')}</div><button class="btn sec" data-a="new">+ ເພີ່ມ</button>${store === 'acc' ? '<button class="btn sec" data-a="newSave">+ ບ່ອນອອມ</button>' : ''}`, {
    kd(d) { k = d.v; s.draw(); }, async new() { const n = await askText(title, 'ຊື່'); if (n) { await put(store, { id: uid(), name: n, kind: k, n: 50 }); s.draw(); } }, async newSave() { const n = await askText('ບ່ອນອອມ', 'ຊື່'); if (n) { await put(store, { id: uid(), name: n, save: true, n: 50 }); s.draw(); } },
    ren(d) { const c = get(store, d.id), e = sheet(c.name, () => `${field('ຊື່', `<input id="nm" value="${esc(c.name)}">`)}<button class="btn" data-a="ok">ບັນທຶກ</button>${['none', 'inone', 'lottery', 'margin', 'fee', 'oout', 'bcel', 'jdb', 'cash'].includes(c.id) ? '' : `<button class="btn txt" data-a="off">${c.off ? 'ສະແດງຄືນ' : 'ເຊື່ອງ'}</button>`}`, { async ok() { const v = $('#nm').value.trim(); if (v) await put(store, { ...c, name: v }); e.close(); s.draw(); }, async off() { await put(store, { ...c, off: !c.off }); e.close(); s.draw(); } }); }
  });
}
function recSheet() {
  const one = r => { const m = { name: '', type: 'in', cat: 'salary', cur: 'LAK', acc: 'bcel', day: 1, ...r, amt: r ? editable(r.amount, r.cur) : '' };
    const e = sheet('ລາຍການປະຈຳ', () => `${seg('ty', [['in', 'ຮັບ'], ['out', 'ຈ່າຍ']], m.type)}${field('ຊື່', inp('name', m.name))}<div class="two">${field('ຈຳນວນ', inp('amt', m.amt, 'inputmode="decimal"'))}${field('ວັນທີຂອງເດືອນ (1–31)', inp('day', m.day, 'inputmode="numeric"'))}${field('ໝວດ', sel('cat', cats(m.type), m.cat))}${field('ບັນຊີ', sel('acc', accs(), m.acc))}</div><button class="btn" data-a="ok">ບັນທຶກ</button>${r ? '<button class="btn bad" data-a="del">ລຶບ</button>' : ''}`, {
      set(k, v) { m[k] = v; }, ty(d) { m.type = d.v; m.cat = d.v === 'in' ? 'salary' : 'none'; e.draw(); }, async ok() { const n = parseNum(m.amt); if (!m.name.trim() || !(n > 0)) throw Error('ໃສ່ຊື່ ແລະ ຈຳນວນກ່ອນ'); const { amt, ...o } = m; await put('rec', { ...o, amount: n, day: Math.min(31, Math.max(1, Math.floor(+m.day) || 1)) }); e.close(); s.draw(); }, async del() { await remove('rec', r.id); e.close(); s.draw(); } }); };
  const s = sheet('ລາຍການປະຈຳເດືອນ', () => `<p class="mut sm">ຮອດວັນທີແລ້ວ ໜ້າຫຼັກຈະຖາມໃຫ້ຢືນຢັນ, ບໍ່ບັນທຶກເອງ. ວັນທີ 29–31: ເດືອນສັ້ນໃຊ້ມື້ສຸດທ້າຍ.</p>${S.rec.length ? `<div class="list">${S.rec.map(r => `<button class="row" data-a="one" data-id="${r.id}"><span class="g"><b class="t">${esc(r.name)}</b><span class="sm mut">ວັນທີ ${r.day}</span></span><b class="n ${r.type === 'in' ? 'cin' : 'cout'}">${money(r.amount, r.cur)}</b></button>`).join('')}</div>` : ''}<button class="btn sec" data-a="one">+ ເພີ່ມ</button>`, { one: d => one(get('rec', d.id)) });
}
function listOf(k) {
  const T = { save: 'ອອມ', fx: 'ແລກເງິນ', pass: 'ເງິນຜ່ານ', skip: 'ບໍ່ໄດ້ບັນທຶກ', chk: 'ຕ້ອງກວດ', del: 'ຖັງຂີ້ເຫຍື້ອ' };
  sheet(T[k], () => { const L = (k === 'del' ? S.tx.filter(t => t.del) : live().filter(t => k === 'chk' ? t.chk : t.type === k)).sort((a, b) => b.date.localeCompare(a.date)); return `${k === 'del' ? '<p class="mut sm">ລຶບຖາວອນຫຼັງ 30 ວັນ.</p>' : k === 'skip' ? '<p class="mut sm">ກົດລາຍການເພື່ອເອົາເຂົ້າລະບົບ.</p>' : ''}${days(L, 1e9, k !== 'fx') || '<p class="mut">ບໍ່ມີລາຍການ.</p>'}`; });
}
function lock() {
  let p = ''; $('#nav').hidden = $('#dock').hidden = true; sheets.slice().reverse().forEach(s => { s.on.closed = null; s.el.remove(); }); sheets.length = 0; V.locked = true;
  const d = m => { app.innerHTML = `<div class="lock"><h1>ໃສ່ PIN</h1><div class="dots">${'●'.repeat(p.length)}${'○'.repeat(4 - p.length)}</div><div class="cout sm" style="height:24px">${m || ''}</div><div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'bs'].map(k => k ? `<button data-a="pinKey" data-v="${k}" aria-label="${k === 'bs' ? 'ລຶບ' : k}">${k === 'bs' ? I.bs : k}</button>` : S.meta.face && faceOk() ? `<button class="fp" data-a="faceKey" aria-label="ສະແກນໜ້າ">${I.fp}</button>` : '<span></span>').join('')}</div></div>`; };
  const unlock = () => { if (!V.locked) return; V.locked = false; draw(); if (V.boot) V.boot(); };
  G.pinKey = async x => { p = x.v === 'bs' ? p.slice(0, -1) : (p + x.v).slice(0, 4); d(); if (p.length === 4) { const ok = (await hashPin(p, S.meta.pin.salt)).h === S.meta.pin.h; p = ''; if (ok) unlock(); else d('PIN ບໍ່ຖືກ'); } };
  G.faceKey = async () => { let ok = false; try { ok = await faceCheck(S.meta.face); } catch (e) { console.error(e); } if (ok) unlock(); else if (V.locked) d('ສະແກນບໍ່ຜ່ານ, ລອງໃໝ່ ຫຼື ໃສ່ PIN'); }; d();
}

// iPhone ບາງເທື່ອຕ້ອງການໃຫ້ກົດອີກເທື່ອຫຼັງສ້າງໄຟລ໌ແລ້ວ
function saved(r) { if (r?.again) { const s = sheet('ໄຟລ໌ພ້ອມແລ້ວ', () => '<button class="btn" data-a="ok">ບັນທຶກໄຟລ໌</button>', { async ok() { if (await r.again()) s.close(); } }); } }

/* ---------- ທ່າສຳຜັດ ---------- */
// ດຶງໜ້າຕ່າງລົງ = ປິດ · ປັດລາຍການໄປຊ້າຍ = ລຶບ (ກູ້ຄືນໄດ້) · ປັດຍອດໃນກວດຄືນ = ປ່ຽນເດືອນ
let tg = null;
document.addEventListener('touchstart', e => {
  tg = null; if (e.touches.length > 1) return; const p = e.touches[0], el = e.target, top = sheets.at(-1);
  const kind = el.closest('[data-grab],.hd,.ehd') && top ? 'down' : el.closest('.row[data-a=tx]') && !top ? 'row' : V.tab === 'rep' && !top && V.mode !== 'custom' && el.closest('.eq') ? 'per' : ''; if (!kind) return;
  tg = { kind, x: p.clientX, y: p.clientY, el: kind === 'down' ? top.box : kind === 'row' ? el.closest('.row') : null, dx: 0, dy: 0, top };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!tg) return; const p = e.touches[0]; tg.dx = p.clientX - tg.x; tg.dy = p.clientY - tg.y;
  if (!tg.lock) { if (Math.hypot(tg.dx, tg.dy) < 10) return; const hor = Math.abs(tg.dx) > Math.abs(tg.dy) * 1.5; if (tg.kind === 'down' ? hor || tg.dy < 0 : !hor) { tg = null; return; } tg.lock = true; }
  if (e.cancelable) e.preventDefault();
  if (tg.kind === 'down') tg.el.style.transform = `translateY(${Math.max(0, tg.dy)}px)`;
  if (tg.kind === 'row') { tg.el.style.transform = `translateX(${Math.min(0, Math.max(-140, tg.dx))}px)`; tg.el.parentNode.classList.toggle('kill', tg.dx < -100); }
}, { passive: false });
const endTouch = e => {
  const t = tg; tg = null; if (!t?.lock) return; if (t.el) t.el.style.transform = ''; t.el?.parentNode.classList.remove('kill'); if (e.type === 'touchcancel') return;
  if (t.kind === 'down' && t.dy > 90) t.top.close();
  if (t.kind === 'row' && t.dx < -100) run(async () => { await trash(get('tx', t.el.dataset.id)); draw(); });
  if (t.kind === 'per' && Math.abs(t.dx) > 60) G.move({ v: t.dx < 0 ? 1 : -1 });
};
document.addEventListener('touchend', endTouch); document.addEventListener('touchcancel', endTouch);
// keyboard ຂອງໂທລະສັບ: ຍົກໜ້າຕ່າງໃຫ້ຢູ່ເທິງ keyboard ສະເໝີ
const vv = window.visualViewport, fit = () => { const k = Math.max(0, innerHeight - vv.height - vv.offsetTop), r = document.documentElement; r.style.setProperty('--kb', (k > 80 ? k : 0) + 'px'); r.style.setProperty('--vvh', vv.height + 'px'); r.classList.toggle('kbd', innerHeight - vv.height > 80); };
vv?.addEventListener('resize', () => { fit(); const f = document.activeElement; if (sheets.length && f?.matches('input,textarea')) f.scrollIntoView({ block: 'nearest' }); }); vv?.addEventListener('scroll', fit);
// ກົດປຸ່ມ ຫຼື ໝວດ ໂດຍ keyboard ບໍ່ປິດ
document.addEventListener('mousedown', e => { if (e.target.closest('.entry button') || e.target.closest('[data-stay]')) e.preventDefault(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') return sheets.at(-1)?.close();
  if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input:not([type=checkbox])')) return;
  e.preventDefault(); const top = sheets.at(-1), nx = e.target.matches('.amt') && top?.box.querySelector('[data-m=note]');
  if (nx) return nx.focus();
  if (!top?.box.contains(e.target) || top.on.keep) return e.target.blur();
  const all = [...top.box.querySelectorAll('input:not([type=checkbox]):not([type=date])')], next = all[all.indexOf(e.target) + 1];
  if (next && !top.on.bare) return next.focus();
  (top.box.querySelector('[data-a=save],[data-a=ok],[data-a=yes],[data-a=do]') || { click() { e.target.blur(); } }).click();
});

/* ---------- ຄຳສັ່ງທົ່ວໄປ ---------- */
const G = {
  reload() { location.reload(); },
  period, filter, go(d) { V.tab = 'rep'; V.k = d.v; V.mode = 'month'; V.d = today(); V.f = {}; draw(); scrollTo(0, 0); },
  tab(d) { if (V.tab === d.v) { scrollTo({ top: 0, behavior: 'smooth' }); return; } V.tab = d.v; draw(); scrollTo(0, 0); }, add(d) { entry(null, { type: d.v }); }, slip() { slipSheet(); }, settings, rules: rulesSheet, learned: learnSheet, more() { V.all = true; draw(); },
  side(d) { V.k = d.v; V.f.cat = ''; V.all = false; draw(); }, cat(d) { V.f.cat = V.f.cat === d.v ? '' : d.v; draw(); },
  move(d) { const n = +d.v; V.d = V.mode === 'day' ? addDays(V.d, n) : V.mode === 'week' ? addDays(V.d, 7 * n) : addMonths(V.d.slice(0, 7), V.mode === 'year' ? 12 * n : n) + '-01'; V.f.cat = ''; V.all = false; draw(); },
  lm(d) { V.lm = addMonths(V.lm, +d.v); draw(); }, lot() { lotSheet(); }, pass() { entry(null, { type: 'pass' }); }, newCarry, carry(d) { carrySheet(d.id); }, listOf(d) { listOf(d.v); },
  set(k, v, el) { if (k === 'slips') { const f = [...el.files]; el.value = ''; if (f.length) slipSheet().files(f); return; } if (k === 'f.q') { V.f.q = v; const [a, z] = range(); $('#rep').innerHTML = side(a, z); return; } if (k.startsWith('f.')) V.f[k.slice(2)] = v; else V[k] = v; draw(); },
  async tx(d) { const t = get('tx', d.id); if (ownerOf(t)) return carrySheet(t.carry);
    if (t.del) { if (await ask('ກູ້ຄືນ', `${titleOf(t)} ${money(t.amount, t.cur)}${t.type === 'fx' ? ' → ' + money(t.toAmount, t.toCur) : ''}`, 'ກູ້ຄືນ')) { const { del, ...x } = t; await put('tx', x); redraw(); } return; }
    if (t.type === 'skip') { const it = { ...t, raw: t.raw || t.amount, name: '', kind: 'single', key: uid(), old: t.id, act: '', cat: 'none', time: t.time || '', memo: '' }; if (t.chk) it.note = t.note; return reviewSheet([it]); }
    if (t.type === 'fx') return fxSheet(t); if (t.lot) return lotSheet(t); entry(t); },
  recDo(d) { const r = get('rec', d.id); entry(null, { type: r.type, amount: r.amount, cur: r.cur, cat: r.cat, acc: r.acc, note: r.name, rec: r.id }); }, async recSkip(d) { await put('rec', { ...get('rec', d.id), last: today().slice(0, 7) }); draw(); },
  goal(d) { goalSheet(d.v); }, async vcur(d) { await setMeta('viewCur', d.v); draw(); }, saveIn() { entry(null, { type: 'save', cur: viewCur() }); }, saveOut() { entry(null, { type: 'save', back: true, cur: viewCur() }); },
  recs: recSheet, catsEdit() { namesSheet('cat', 'ໝວດ', [['out', 'ລາຍຈ່າຍ'], ['in', 'ລາຍຮັບ']]); }, accEdit() { namesSheet('acc', 'ບັນຊີ'); },
  budget() { spendSheet(); },
  export() { const [a, z] = V.tab === 'rep' ? range() : [today().slice(0, 7) + '-01', today()], m = { what: 'all', a, z }; const s = sheet('ສົ່ງອອກ', () => `${seg('w', [['all', 'ທັງໝົດ'], ['in', 'ລາຍຮັບ'], ['out', 'ລາຍຈ່າຍ']], m.what)}<div class="two">${field('ຈາກ', inp('a', m.a, 'type="date"'))}${field('ຫາ', inp('z', m.z, 'type="date"'))}</div><button class="btn" data-a="xl">Excel</button><button class="btn sec" data-a="pdf">PDF</button>`, { w(d) { m.what = d.v; s.draw(); }, set(k, v) { m[k] = v; }, xl: async () => saved(await toExcel(m.what, m.a, m.z)), pdf: async () => saved(await toPdf(m.what, m.a, m.z)) }); },
  async backup() { const p = await askText('Backup', 'ຕັ້ງລະຫັດໃຫ້ໄຟລ໌ backup', { type: 'password', yes: 'ສ້າງ backup', hint: 'ຈື່ລະຫັດໄວ້: ຖ້າລືມ ຈະເປີດໄຟລ໌ນີ້ບໍ່ໄດ້. ເກັບໄຟລ໌ໄວ້ iCloud ຫຼື Google Drive.' }); if (p === null) return; if (p.length < 4) throw Error('ລະຫັດຕ້ອງມີຢ່າງໜ້ອຍ 4 ຕົວ'); const f = new Blob([await exportBackup(p)], { type: 'application/json' });
    const s = sheet('Backup ພ້ອມແລ້ວ', () => '<p>ກົດເພື່ອເລືອກບ່ອນເກັບໄຟລ໌.</p><button class="btn" data-a="ok">ບັນທຶກໄຟລ໌</button>', { async ok() { if (await share(f, `banxi-backup-${today()}.json`) === true) { await setMeta('backup', Date.now()); s.close(); redraw(); } } }); },
  restore() { const el = document.createElement('input'); el.type = 'file'; el.accept = '.json,application/json'; el.hidden = true; document.body.append(el); setTimeout(() => el.remove(), 3e5); el.onchange = () => el.files[0] && run(async () => { const txt = await el.files[0].text(); let data = await readBackup(txt); if (!data) { const p = await askText('ກູ້ຄືນ backup', 'ລະຫັດຂອງໄຟລ໌', { type: 'password', yes: 'ເປີດ' }); if (!p) return; data = await readBackup(txt, p); }
    const has = live().length, s = sheet('ນຳເຂົ້າຂໍ້ມູນ', () => `<p>ໄຟລ໌ນີ້ມີ ${data.tx?.length || 0} ລາຍການ.</p><button class="btn" data-a="m">${has ? 'ລວມກັບຂໍ້ມູນປັດຈຸບັນ' : 'ນຳເຂົ້າ'}</button>${has ? `<button class="btn out" data-a="r">ແທນທີ່ຂໍ້ມູນປັດຈຸບັນ (${has} ລາຍການ)</button>` : ''}`, { async m() { await restore(data, false); s.close(); redraw(); toast('ນຳເຂົ້າແລ້ວ'); }, async r() { await restore(data, true); s.close(); redraw(); toast('ກູ້ຄືນແລ້ວ'); } }); }); el.click(); },
  // ຕັ້ງ ຫຼື ປ່ຽນ PIN. ທຸກຊ່ອງໃນແຜ່ນດຽວ: iOS ບໍ່ເປີດແປ້ນພິມໃຫ້ຖ້າ focus ຫຼັງ await
  pinSet() {
    const old = S.meta.pin, name = old ? 'ປ່ຽນ PIN' : 'ຕັ້ງ PIN', inp = (id, lab) => field(lab, `<input id="${id}" class="pin" type="tel" maxlength="4" autocomplete="off">`);
    const s = sheet(name, () => `${old ? inp('pin0', 'PIN ປັດຈຸບັນ') : ''}${inp('pin1', 'PIN ໃໝ່ (ຕົວເລກ 4 ໂຕ)')}${inp('pin2', 'ພິມ PIN ໃໝ່ອີກຄັ້ງ')}<p class="mut sm">ຖ້າລືມ PIN ຕ້ອງຕິດຕັ້ງແອັບໃໝ່ ແລ້ວກູ້ຈາກ backup.</p><button class="btn" data-a="yes">${name}</button>`, { yes: async () => {
      const [a, b, c] = ['#pin0', '#pin1', '#pin2'].map(q => $(q)?.value.trim());
      if (old && (await hashPin(a, old.salt)).h !== old.h) throw Error('PIN ປັດຈຸບັນບໍ່ຖືກ');
      if (!/^\d{4}$/.test(b)) throw Error('PIN ໃໝ່ຕ້ອງເປັນຕົວເລກ 4 ໂຕ');
      if (b !== c) throw Error('PIN ໃໝ່ສອງຊ່ອງບໍ່ກົງກັນ');
      await setMeta('pin', await hashPin(b)); s.close(); redraw(); toast(old ? 'ປ່ຽນ PIN ແລ້ວ' : 'ຕັ້ງ PIN ແລ້ວ');
    } }); $(old ? '#pin0' : '#pin1').focus();
  },
  async pinOff() { const p = await askText('ປິດ PIN', 'PIN ປັດຈຸບັນ', { type: 'password', yes: 'ປິດ PIN' }); if (!p) return; if ((await hashPin(p, S.meta.pin.salt)).h !== S.meta.pin.h) throw Error('PIN ບໍ່ຖືກ'); await setMeta('face', null); await setMeta('pin', null); toast('ປິດ PIN ແລ້ວ'); redraw(); },
  async faceOn() {
    let f; try { f = await faceAdd(); } catch (e) { console.error(e); throw Error('ເປີດ Face ID ບໍ່ສຳເລັດ, ລອງໃໝ່'); }
    await setMeta('face', f); redraw(); toast('ເປີດ Face ID ແລ້ວ');
  },
  async faceOff() { if (!await ask('ປິດ Face ID', 'ຈະໃຊ້ PIN ຢ່າງດຽວ. Passkey ຂອງ banxi ຍັງຢູ່ໃນແອັບ Passwords, ລຶບເອງໄດ້.', 'ປິດ Face ID')) return; await setMeta('face', null); redraw(); toast('ປິດ Face ID ແລ້ວ'); },
  async ocr() { toast('ກຳລັງໂຫຼດ…'); await ready(); toast('ພ້ອມໃຊ້ offline ແລ້ວ'); },
  async wipe() { if (await ask('ລຶບຂໍ້ມູນທັງໝົດ', 'ທຸກລາຍການໃນເຄື່ອງນີ້ຈະຫາຍ ແລະ ກູ້ຄືນໄດ້ຈາກ backup ເທົ່ານັ້ນ.', 'ລຶບທັງໝົດ', 1)) { await wipe(); location.reload(); } }
};
function draw() {
  if (V.locked) return;
  app.innerHTML = { home, rep: review, save: saveView, lot: lottery, carry: carryView }[V.tab]();
  const n = $('#nav'); n.hidden = false; $('#dock').hidden = V.tab !== 'home'; document.body.classList.toggle('docked', V.tab === 'home');
  n.innerHTML = [['home', 'ໜ້າຫຼັກ', I.home], ['rep', 'ກວດຄືນ', I.book], ['save', 'ອອມ', I.save], ['lot', 'ຫວຍ', I.lot], ['carry', 'ຍອດຍົກ', I.carry]].map(([k, t, i]) => `<button data-a="tab" data-v="${k}"${V.tab === k ? ' aria-current="page"' : ''}>${i}${t}</button>`).join('');
}
// ປິດ splash: ສະແດງຢ່າງໜ້ອຍ 500ms ນັບແຕ່ຂຶ້ນຈໍ ເພື່ອບໍ່ໃຫ້ກະພິບ
function hideSplash(shown) {
  const el = $('#splash'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  setTimeout(() => { el.classList.add('bye'); setTimeout(() => el.remove(), still ? 0 : 200); }, Math.max(0, 500 - (performance.now() - shown)));
}
async function boot() {
  const shown = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? performance.now();
  try { await open(); } catch (e) { console.error(e); $('#splash').remove(); app.innerHTML = `<h1>ເປີດບ່ອນເກັບຂໍ້ມູນບໍ່ໄດ້</h1><p>ກວດວ່າບໍ່ໄດ້ໃຊ້ໂໝດສ່ວນຕົວ (Private) ແລ້ວລອງໃໝ່.</p><button class="btn" data-a="reload">ລອງໃໝ່</button><p class="mut sm">ເວີຊັນ ${VERSION} · ${esc(e?.name)}: ${esc(e?.message)}</p>`; return; }
  V.boot = async () => { V.boot = null; if (!location.search.includes('share=1')) return; history.replaceState(0, '', './'); const c = await caches.open('ledger-pwa-share'), ks = await c.keys(), fs = await Promise.all(ks.map(async k => (await c.match(k)).blob())); await caches.delete('ledger-pwa-share'); if (fs.length) run(() => slipSheet().files(fs)); };
  $('#splash [role=status]').textContent = 'ກຳລັງກຽມໜ້າຈໍ…';
  if (S.meta.pin) lock(); else { draw(); V.boot(); }
  hideSplash(shown);
  let hid = 0, day = today();
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = Date.now(); return; } if (S.meta.pin && !V.locked && Date.now() - hid > 6e4) lock(); else if (day !== today()) { day = today(); if (!sheets.length) draw(); } });
  if ('serviceWorker' in navigator) {
    const r = await navigator.serviceWorker.register('sw.js').catch(() => null); if (!r) return;
    const had = !!navigator.serviceWorker.controller, offer = w => toast('ມີເວີຊັນໃໝ່', 'ອັບເດດ', () => w.postMessage('update'));
    if (r.waiting && had) offer(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
    let re = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !re) { re = true; location.reload(); } });
  }
}
boot();
