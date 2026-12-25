import { parseNotes } from './parser.js';

// ---------- ສະກຸນເງິນ (ເງິນເກັບເປັນຈຳນວນເຕັມຂອງຫົວໜ່ວຍນ້ອຍສຸດ ເພື່ອບໍ່ໃຫ້ເສດຜິດ) ----------
const CUR = {
  LAK: { name: 'ກີບ', sym: '₭', dec: 0 },
  THB: { name: 'ບາດ', sym: '฿', dec: 2 },
  USD: { name: 'ໂດລາ', sym: '$', dec: 2 },
};
const ACC = { BCEL: 'BCEL', JDB: 'JDB', CASH: 'ເງິນສົດ' };
const TYPE = { expense: 'ລາຍຈ່າຍ', income: 'ລາຍຮັບ', saving: 'ເງິນເກັບ', move: 'ໂອນ' };
const DEFAULT_CATS = [
  ['expense', 'ໃຊ້ຈ່າຍປະຈຳວັນ'], ['expense', 'ບັດ'], ['expense', 'ກິລາ/ບັນເທີງ'], ['expense', 'ຂອງຂວັນ/ງານສັງຄົມ'], ['expense', 'ລົດ'],
  ['income', 'BCEL Lottery'], ['income', 'ໂບນັດ Lottery'], ['saving', 'EasyGold'], ['saving', 'ເງິນເກັບອື່ນໆ'],
  ['expense', 'ອາຫານ'], ['expense', 'ນ້ຳມັນ/ເດີນທາງ'], ['expense', 'ຄ່າເຮືອນ/ນ້ຳ/ໄຟ'],
  ['expense', 'ໂທລະສັບ/ເນັດ'], ['expense', 'ຊື້ເຄື່ອງ'], ['expense', 'ສຸຂະພາບ'], ['expense', 'ອື່ນໆ'],
  ['income', 'ເງິນເດືອນ'], ['income', 'ວຽກເສີມ'], ['income', 'ຂາຍເຄື່ອງ'], ['income', 'ອື່ນໆ'],
];
const MONTHS = ['ມັງກອນ', 'ກຸມພາ', 'ມີນາ', 'ເມສາ', 'ພຶດສະພາ', 'ມິຖຸນາ', 'ກໍລະກົດ', 'ສິງຫາ', 'ກັນຍາ', 'ຕຸລາ', 'ພະຈິກ', 'ທັນວາ'];
const DAYS = ['ອາທິດ', 'ຈັນ', 'ອັງຄານ', 'ພຸດ', 'ພະຫັດ', 'ສຸກ', 'ເສົາ'];

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const newId = () => crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2);

function plain(minor, cur) {
  const { dec } = CUR[cur], n = Math.abs(minor), base = 10 ** dec;
  const whole = String(Math.floor(n / base)).replace(/\B(?=(\d{3})+$)/g, ',');
  const frac = n % base;
  return whole + (frac ? '.' + String(frac).padStart(dec, '0') : '');
}
const money = (m, c) => `${m < 0 ? '−' : ''}${plain(m, c)} ${CUR[c].sym}`;
const signed = (m, c) => (m > 0 ? '+' : '') + money(m, c);

// ຄືນ null ຖ້າຂຽນຕົວເລກບໍ່ຖືກ
function toMinor(text, cur) {
  const s = text.replace(/[,\s]/g, ''), { dec } = CUR[cur];
  const m = /^(\d+)(?:\.(\d*))?$/.exec(s);
  if (!m || (m[2] || '').length > dec) return null;
  const v = Number(m[1]) * 10 ** dec + Number((m[2] || '').padEnd(dec, '0') || 0);
  return v <= 1e14 ? v : null;
}

// ---------- ຖານຂໍ້ມູນ IndexedDB ----------
let db;
const openDb = () => new Promise((ok, no) => {
  const r = indexedDB.open('banxi', 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore('tx', { keyPath: 'id' });
    r.result.createObjectStore('cats', { keyPath: 'id' });
    r.result.createObjectStore('meta', { keyPath: 'key' });
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const all = store => new Promise((ok, no) => {
  const r = db.transaction(store).objectStore(store).getAll();
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const write = fn => new Promise((ok, no) => {
  const t = db.transaction(['tx', 'cats', 'meta'], 'readwrite');
  t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error);
  fn(t.objectStore('tx'), t.objectStore('cats'), t.objectStore('meta'));
});

let txs = [], cats = [], meta = {};
const ui = { cur: 'LAK', acc: '', mode: 'day', date: today(), q: '' };
const catName = id => cats.find(c => c.id === id)?.name || 'ບໍ່ມີໝວດ';
const openOf = (acc, cur) => meta.openings?.[`${acc}|${cur}`] || 0;
const opening = (cur, acc = ui.acc) => acc ? openOf(acc, cur) : Object.keys(ACC).reduce((s, a) => s + openOf(a, cur), 0);
// ຜົນຕໍ່ເງິນຄົງເຫຼືອ: ການໂອນບໍ່ປ່ຽນຍອດລວມ ແຕ່ປ່ຽນຍອດຂອງແຕ່ລະບັນຊີ
function effect(t, acc = ui.acc) {
  if (t.type === 'move') return !acc ? 0 : t.acc === acc ? -t.amt : t.amt;
  return t.type === 'income' ? t.amt : -t.amt;
}
const inAcc = (t, acc = ui.acc) => !acc || t.acc === acc || (t.type === 'move' && t.to === acc);
const balance = list => list.reduce((s, t) => s + effect(t), 0);
const setMeta = async (key, value) => { await write((_, __, m) => m.put({ key, value })); meta[key] = value; };
async function load() {
  [txs, cats] = await Promise.all([all('tx'), all('cats')]);
  meta = Object.fromEntries((await all('meta')).map(m => [m.key, m.value]));
  // ຂໍ້ມູນຈາກລຸ້ນ 1 ບໍ່ມີບັນຊີ: ຈັດໄວ້ໃນເງິນສົດ
  txs.forEach(t => { t.acc ||= 'CASH'; });
  if (!meta.openings && meta.opening) meta.openings = Object.fromEntries(Object.entries(meta.opening).map(([c, v]) => ['CASH|' + c, v]));
}

// ---------- ຄິດໄລ່ ----------
function totals(list) {
  const s = { income: 0, expense: 0, saving: 0, move: 0 };
  for (const t of list) s[t.type] += t.amt;
  return { ...s, net: s.income - s.expense };
}
const keyLen = { day: 10, month: 7, year: 4 };
function periodData() {
  const n = keyLen[ui.mode], key = ui.date.slice(0, n);
  const mine = txs.filter(t => t.cur === ui.cur && inAcc(t));
  const list = mine.filter(t => t.date.slice(0, n) === key);
  const carried = opening(ui.cur) + balance(mine.filter(t => t.date.slice(0, n) < key));
  return { list, carried, left: carried + balance(list), ...totals(list) };
}
const cls = n => n > 0 ? 'pos' : n < 0 ? 'neg' : 'zero';
const status = n => n > 0 ? 'ເກີນດຸນ' : n < 0 ? 'ຂາດດຸນ' : 'ສົມດຸນ';

// ---------- ສະແດງຜົນ ----------
const dayLabel = s => { const d = parseDate(s); return `ວັນ${DAYS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };
function periodLabel() {
  const d = parseDate(ui.date);
  if (ui.mode === 'day') return ui.date === today() ? `ມື້ນີ້ ${d.getDate()}/${d.getMonth() + 1}` : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  return ui.mode === 'month' ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : `ປີ ${d.getFullYear()}`;
}
const label = t => t.type === 'move' ? `ໂອນ ${ACC[t.acc]} → ${ACC[t.to]}` : catName(t.catId);
function itemHtml(t) {
  const c = t.type === 'income' ? 'in' : t.type === 'expense' ? 'out' : 'sav';
  const amt = t.type === 'move' && !ui.acc ? money(t.amt, t.cur) : signed(effect(t), t.cur);
  const sub = [t.desc && label(t), t.type === 'saving' && TYPE.saving, t.type !== 'move' && !ui.acc && ACC[t.acc]].filter(Boolean).join(' · ');
  return `<button class="item" data-id="${esc(t.id)}"><div><p>${esc(t.desc || label(t))}</p>${sub ? `<small>${esc(sub)}</small>` : ''}</div><strong class="${c}">${amt}</strong></button>`;
}
function catHtml(list) {
  const out = list.filter(t => t.type === 'expense'), sum = totals(out).expense;
  if (!sum) return '';
  const by = new Map();
  for (const t of out) by.set(t.catId, (by.get(t.catId) || 0) + t.amt);
  return `<details class="bycat" ${ui.catOpen ? 'open' : ''}><summary>ລາຍຈ່າຍແຍກຕາມໝວດ</summary>` + [...by].sort((a, b) => b[1] - a[1])
    .map(([id, n]) => `<div class="cline"><span>${esc(catName(id))}</span><span>${money(n, ui.cur)} (${Math.round(n / sum * 100)}%)</span><i style="width:${n / sum * 100}%"></i></div>`).join('') + '</details>';
}

function groupHtml(list) {
  const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const groups = new Map();
  for (const t of sorted) groups.set(t.date, [...(groups.get(t.date) || []), t]);
  return [...groups].map(([d, l]) => {
    const { net } = totals(l);
    return `<div class="day"><span>${dayLabel(d)}</span><span>${status(net)} ${signed(net, ui.cur)}</span></div>` + l.map(itemHtml).join('');
  }).join('');
}

function render() {
  $('curs').innerHTML = Object.entries(CUR).map(([c, x]) => {
    const bal = opening(c) + balance(txs.filter(t => t.cur === c && inAcc(t) && t.date <= today()));
    return `<button data-cur="${c}" aria-pressed="${c === ui.cur}"><b>${x.name}</b><span>${money(bal, c)}</span></button>`;
  }).join('');
  document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === ui.mode));
  $('accs').innerHTML = [['', 'ທຸກບັນຊີ'], ...Object.entries(ACC)].map(([k, n]) => `<button data-acc="${k}" aria-pressed="${k === ui.acc}">${n}</button>`).join('');
  const favs = meta.favs || [];
  $('favs').hidden = !favs.length;
  $('favs').innerHTML = favs.map(f => `<button data-fav="${esc(f.id)}"><b>${esc(f.desc || label(f))}</b> ${money(f.amt, f.cur)}</button>`).join('');
  $('label').textContent = periodLabel();

  const p = periodData(), c = ui.cur;
  $('sum').innerHTML = `<div class="status ${cls(p.net)}">${status(p.net)}</div>
    <div class="net">${signed(p.net, c)}</div>
    <div class="ratio" aria-hidden="true"><i class="i" style="flex:${p.income}"></i><i class="o" style="flex:${p.expense}"></i></div>
    <dl><dt>ລາຍຮັບ</dt><dd class="pos">${money(p.income, c)}</dd>
    <dt>ລາຍຈ່າຍ</dt><dd class="neg">${money(p.expense, c)}</dd>
    ${p.saving ? `<dt>ເງິນເກັບ</dt><dd>${money(p.saving, c)}</dd>` : ''}
    <dt>ຍອດຍົກມາ</dt><dd>${money(p.carried, c)}</dd>
    <dt class="t">ເງິນຄົງເຫຼືອ</dt><dd class="t">${money(p.left, c)}</dd></dl>`;

  const q = ui.q.trim().toLowerCase();
  if (q) {
    const hit = txs.filter(t => t.cur === c && inAcc(t) && `${t.desc} ${label(t)}`.toLowerCase().includes(q));
    $('list').innerHTML = hit.length
      ? `<p class="hint">ພົບ ${hit.length} ລາຍການໃນສະກຸນ${CUR[c].name} ທຸກວັນທີ</p>${groupHtml(hit)}`
      : `<p class="empty">ບໍ່ພົບລາຍການໃນສະກຸນ${CUR[c].name}</p>`;
  } else if (!p.list.length) {
    $('list').innerHTML = `<p class="empty">ຍັງບໍ່ມີລາຍການ${CUR[c].name}ໃນໄລຍະນີ້</p>`;
  } else if (ui.mode === 'year') {
    const months = [...new Set(p.list.map(t => t.date.slice(0, 7)))].sort().reverse();
    $('list').innerHTML = catHtml(p.list) + '<div class="day"><span>ແຍກຕາມເດືອນ</span></div>' + months.map(m => {
      const s = totals(p.list.filter(t => t.date.startsWith(m)));
      return `<button class="item" data-month="${m}"><div><p>${MONTHS[+m.slice(5) - 1]}</p><small>ຮັບ ${money(s.income, c)}, ຈ່າຍ ${money(s.expense, c)}</small></div><strong class="${s.net < 0 ? 'out' : 'in'}">${signed(s.net, c)}</strong></button>`;
    }).join('');
  } else $('list').innerHTML = (ui.mode === 'month' ? catHtml(p.list) : '') + groupHtml(p.list);
}

let toastTimer;
function toast(msg, undo) {
  const [s, b] = $('toast').children;
  s.textContent = msg; b.hidden = !undo; b.textContent = 'ຍົກເລີກ';
  b.onclick = () => { $('toast').hidden = true; undo?.(); };
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, undo ? 7000 : 3000);
}
const guard = fn => async (...a) => {
  try { await fn(...a); } catch (e) { console.error(e); toast('ບັນທຶກບໍ່ສຳເລັດ. ກະລຸນາລອງໃໝ່.'); }
};

// ---------- ຟອມລາຍການ ----------
let form = null;
function openTx(t, keep) {
  form = t ? { ...t } : { type: keep?.type || 'expense', cur: ui.cur, acc: keep?.acc || ui.acc || meta.lastAcc || 'BCEL', to: 'JDB', catId: keep?.catId || null };
  form.to ||= form.acc === 'JDB' ? 'BCEL' : 'JDB';
  $('txTitle').textContent = t ? 'ແກ້ໄຂລາຍການ' : 'ເພີ່ມລາຍການ';
  $('txForm').elements.type.value = form.type;
  $('amt').value = t ? plain(t.amt, t.cur) : '';
  $('desc').value = t?.desc || '';
  $('date').value = t?.date || keep?.date || (ui.mode === 'day' ? ui.date : today());
  $('del').hidden = !t; $('more').hidden = !!t; $('fav').checked = false; $('err').textContent = '';
  drawForm();
  if (!$('txDlg').open) $('txDlg').showModal();
  if (!t) $('amt').focus();
}
const segHtml = (key, val) => Object.entries(ACC).map(([k, n]) => `<button type="button" data-${key}="${k}" aria-pressed="${k === val}">${n}</button>`).join('');
function drawForm() {
  const mv = form.type === 'move';
  $('accLbl').textContent = mv ? 'ຈາກບັນຊີ' : 'ບັນຊີ';
  $('txAcc').innerHTML = segHtml('a', form.acc); $('txTo').innerHTML = segHtml('to', form.to);
  $('toWrap').hidden = !mv; $('catWrap').hidden = mv;
  $('txCurs').innerHTML = Object.entries(CUR).map(([c, x]) => `<button type="button" data-cur="${c}" aria-pressed="${c === form.cur}">${x.sym} ${x.name}</button>`).join('');
  $('chips').innerHTML = cats.filter(c => c.type === form.type && (!c.hidden || c.id === form.catId))
    .sort((a, b) => a.order - b.order)
    .map(c => `<button type="button" data-cat="${esc(c.id)}" aria-pressed="${c.id === form.catId}">${esc(c.name)}</button>`).join('');
}
// ໃສ່ຈຸດຂັ້ນຫຼັກພັນໃນຂະນະພິມ ໂດຍຮັກສາຕຳແໜ່ງເຄີເຊີ
function groupInput(el) {
  const right = el.value.slice(el.selectionStart).replace(/,/g, '').length;
  let [w, ...f] = el.value.replace(/[^\d.]/g, '').split('.');
  w = w.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+$)/g, ',');
  el.value = w + (f.length ? '.' + f.join('') : '');
  let pos = el.value.length, left = right;
  while (left > 0 && pos > 0) if (el.value[--pos] !== ',') left--;
  el.setSelectionRange(pos, pos);
}
$('amt').oninput = e => groupInput(e.target);
$('txForm').onchange = e => { if (e.target.name === 'type') { form.type = e.target.value; form.catId = null; drawForm(); } };
$('txCurs').onclick = e => { const b = e.target.closest('button'); if (b) { form.cur = b.dataset.cur; drawForm(); } };
$('txAcc').onclick = e => { const v = e.target.dataset.a; if (v) { form.acc = v; drawForm(); } };
$('txTo').onclick = e => { const v = e.target.dataset.to; if (v) { form.to = v; drawForm(); } };
$('chips').onclick = e => { const b = e.target.closest('button'); if (b) { form.catId = form.catId === b.dataset.cat ? null : b.dataset.cat; drawForm(); } };

$('txForm').onsubmit = guard(async e => {
  e.preventDefault();
  const amt = toMinor($('amt').value, form.cur), date = $('date').value;
  if (!amt) {
    $('err').textContent = CUR[form.cur].dec ? 'ໃສ່ຈຳນວນເງິນຫຼາຍກວ່າ 0 (ທົດສະນິຍົມບໍ່ເກີນ 2 ຕຳແໜ່ງ)' : 'ໃສ່ຈຳນວນເງິນຫຼາຍກວ່າ 0 (ກີບບໍ່ມີທົດສະນິຍົມ)';
    $('amt').focus(); return;
  }
  if (!date) { $('err').textContent = 'ເລືອກວັນທີ'; return; }
  if (form.type === 'move' && form.acc === form.to) { $('err').textContent = 'ເລືອກສອງບັນຊີທີ່ຕ່າງກັນ'; return; }
  const more = e.submitter?.id === 'more';
  const t = { id: form.id || newId(), type: form.type, cur: form.cur, acc: form.acc, amt, date, catId: form.type === 'move' ? null : form.catId, desc: $('desc').value.trim(), at: form.at || Date.now() };
  if (form.type === 'move') t.to = form.to;
  await write(s => s.put(t));
  if ($('fav').checked) { const { date: _, at: __, ...f } = t; await setMeta('favs', [...(meta.favs || []), { ...f, id: newId() }]); }
  await setMeta('lastAcc', t.acc);
  txs = [...txs.filter(x => x.id !== t.id), t];
  ui.cur = t.cur; ui.date = t.date;
  if (!inAcc(t)) ui.acc = '';
  render();
  if (more) { openTx(null, t); $('err').textContent = `ບັນທຶກແລ້ວ: ${money(t.amt, t.cur)}`; }
  else { $('txDlg').close(); toast('ບັນທຶກແລ້ວ'); }
  navigator.storage?.persist?.();
});
$('del').onclick = guard(async () => {
  const t = txs.find(x => x.id === form.id);
  await write(s => s.delete(t.id));
  txs = txs.filter(x => x !== t);
  $('txDlg').close(); render();
  toast('ລຶບແລ້ວ', guard(async () => { await write(s => s.put(t)); txs.push(t); render(); }));
});

// ---------- ຕັ້ງຄ່າ ----------
function drawSettings() {
  $('openForm').innerHTML = Object.entries(ACC).map(([a, n]) => `<fieldset><legend>${n}</legend>` + Object.entries(CUR).map(([c, x]) => `<label>${x.name}<input id="o${a}${c}" inputmode="decimal" autocomplete="off" value="${plain(openOf(a, c), c)}"></label>`).join('') + '</fieldset>').join('') + '<button class="primary">ບັນທຶກຍອດເລີ່ມຕົ້ນ</button>';
  $('favList').innerHTML = (meta.favs || []).map(f => `<div class="cat"><span>${esc(f.desc || label(f))} <small>${TYPE[f.type]} ${money(f.amt, f.cur)}</small></span><button data-delfav="${esc(f.id)}">ລຶບ</button></div>`).join('') || '<p class="hint">ຍັງບໍ່ມີ. ຕິກ "ເກັບເປັນລາຍການປະຈຳ" ຕອນເພີ່ມລາຍການ.</p>';
  $('cats').innerHTML = cats.filter(c => !c.hidden).sort((a, b) => a.type.localeCompare(b.type) || a.order - b.order)
    .map(c => `<div class="cat"><span>${esc(c.name)} <small>${TYPE[c.type]}</small></span><button data-hide="${esc(c.id)}" aria-label="ລຶບໝວດ ${esc(c.name)}">ລຶບ</button></div>`).join('');
  $('lastBackup').textContent = meta.lastBackup
    ? `ສຳຮອງຫຼ້າສຸດ: ${dayLabel(meta.lastBackup)}`
    : 'ຂໍ້ມູນຢູ່ໃນເຄື່ອງນີ້ເທົ່ານັ້ນ. ຄວນສຳຮອງເປັນປະຈຳ.';
}
$('openForm').oninput = e => groupInput(e.target);
$('openForm').onsubmit = guard(async e => {
  e.preventDefault();
  const o = {};
  for (const a in ACC) for (const c in CUR) {
    const v = toMinor($('o' + a + c).value || '0', c);
    if (v === null) return toast(`ຍອດເລີ່ມຕົ້ນ ${ACC[a]} ${CUR[c].name} ບໍ່ຖືກຕ້ອງ`);
    o[`${a}|${c}`] = v;
  }
  await setMeta('openings', o); render(); toast('ບັນທຶກຍອດເລີ່ມຕົ້ນແລ້ວ'); $('setDlg').close();
});
$('catForm').onsubmit = guard(async e => {
  e.preventDefault();
  const name = $('catName').value.trim(); if (!name) return;
  const c = { id: newId(), type: $('catType').value, name, order: Date.now() };
  await write((_, s) => s.put(c)); cats.push(c); $('catName').value = ''; drawSettings();
});
// ໝວດທີ່ລຶບຈະຖືກເຊື່ອງ ເພື່ອໃຫ້ລາຍການເກົ່າຍັງສະແດງຊື່ໝວດໄດ້
$('cats').onclick = guard(async e => {
  const id = e.target.dataset.hide; if (!id) return;
  const c = { ...cats.find(x => x.id === id), hidden: true };
  await write((_, s) => s.put(c)); cats = cats.map(x => x.id === id ? c : x); drawSettings();
});

async function saveFile(name, type, text) {
  const file = new File([text], name, { type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return true;
}
$('backup').onclick = guard(async () => {
  const data = { app: 'banxi', version: 2, tx: txs, cats, openings: meta.openings || {}, favs: meta.favs || [] };
  // .txt ໃຊ້ໄດ້ກັບເມນູແບ່ງປັນຂອງມືຖືທຸກລຸ້ນ (ຫຼາຍເຄື່ອງບໍ່ຍອມແບ່ງປັນ .json)
  if (await saveFile(`banxi-backup-${today()}.txt`, 'text/plain', JSON.stringify(data))) {
    await setMeta('lastBackup', today()); drawSettings();
  }
});
$('csv').onclick = guard(async () => {
  const cell = v => { let s = String(v); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [...txs].sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at).map(t => {
    const n = (t.amt / 10 ** CUR[t.cur].dec).toFixed(CUR[t.cur].dec);
    return [t.date, cell(ACC[t.acc]), t.cur, ...['income', 'expense', 'saving', 'move'].map(k => t.type === k ? n : ''), cell(label(t)), cell(t.desc)].join(',');
  });
  await saveFile(`banxi-${today()}.csv`, 'text/csv', '\ufeff' + ['ວັນທີ,ບັນຊີ,ສະກຸນເງິນ,ລາຍຮັບ,ລາຍຈ່າຍ,ເງິນເກັບ,ໂອນ,ໝວດໝູ່,ຄຳອະທິບາຍ', ...rows].join('\r\n'));
});
function checkBackup(d) {
  const okAmt = n => Number.isSafeInteger(n) && n >= 0;
  const okType = t => Object.hasOwn(TYPE, t), okAcc = a => Object.hasOwn(ACC, a);
  const okTx = t => typeof t.id === 'string' && okType(t.type) && Object.hasOwn(CUR, t.cur) && okAmt(t.amt) && typeof t.desc === 'string' && (d.version === 1 || okAcc(t.acc)) && (t.type !== 'move' || okAcc(t.to));
  return d?.app === 'banxi' && [1, 2].includes(d.version) && Array.isArray(d.tx) && Array.isArray(d.cats)
    && d.tx.every(t => okTx(t) && /^\d{4}-\d\d-\d\d$/.test(t.date))
    && d.cats.every(c => typeof c.id === 'string' && okType(c.type) && typeof c.name === 'string')
    && Object.values(d.openings || d.opening || {}).every(okAmt) && (d.favs === undefined || (Array.isArray(d.favs) && d.favs.every(okTx)));
}
$('restore').onclick = () => $('file').click();
$('file').onchange = guard(async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); } catch { /* ກວດຂ້າງລຸ່ມ */ }
  if (!checkBackup(d)) return toast('ໄຟລ໌ນີ້ບໍ່ແມ່ນໄຟລ໌ສຳຮອງຂອງແອັບ');
  if (!confirm(`ແທນທີ່ ${txs.length} ລາຍການໃນເຄື່ອງ ດ້ວຍ ${d.tx.length} ລາຍການຈາກໄຟລ໌?`)) return;
  await write((t, c, m) => {
    t.clear(); c.clear();
    d.tx.forEach(x => t.put(x)); d.cats.forEach(x => c.put(x));
    m.put({ key: 'opening', value: d.opening || {} });
    d.openings ? m.put({ key: 'openings', value: d.openings }) : m.delete('openings');
    m.put({ key: 'favs', value: d.favs || [] });
  });
  await load(); await seed(); drawSettings(); render(); $('setDlg').close(); toast('ກູ້ຄືນຂໍ້ມູນແລ້ວ');
});

$('favList').onclick = guard(async e => {
  const id = e.target.dataset.delfav; if (!id) return;
  await setMeta('favs', meta.favs.filter(f => f.id !== id)); drawSettings(); render();
});

// ---------- ລາຍການປະຈຳ: ກົດເທື່ອດຽວ ----------
async function addMany(list, msg) {
  await write(s => list.forEach(t => s.put(t)));
  txs.push(...list); render();
  const ids = new Set(list.map(t => t.id));
  toast(msg, guard(async () => { await write(s => ids.forEach(i => s.delete(i))); txs = txs.filter(t => !ids.has(t.id)); render(); }));
  navigator.storage?.persist?.();
}
$('favs').onclick = guard(async e => {
  const b = e.target.closest('button'); if (!b) return;
  const f = meta.favs.find(x => x.id === b.dataset.fav), date = ui.mode === 'day' ? ui.date : today();
  ui.cur = f.cur;
  await addMany([{ ...f, id: newId(), date, at: Date.now() }], `ບັນທຶກ ${f.desc || label(f)} ${money(f.amt, f.cur)}`);
});

// ---------- ຈົດໄວ / ວາງບັນທຶກເກົ່າ ----------
function guessCat(x) {
  const d = x.desc.toLowerCase();
  const pick = x.type === 'saving' ? (/easy ?gold/.test(d) ? 'EasyGold' : 'ເງິນເກັບອື່ນໆ')
    : x.type === 'income' ? (x.lottery ? 'BCEL Lottery' : /lottery/.test(d) ? 'ໂບນັດ Lottery' : /salary|ເງິນເດືອນ/.test(d) ? 'ເງິນເດືອນ' : /kha khg|ຂາຍ/.test(d) ? 'ຂາຍເຄື່ອງ' : 'ອື່ນໆ')
    : /golf|football/.test(d) ? 'ກິລາ/ບັນເທີງ' : /gift|wedding|\bbd\b|\bmom\b|ຂອງຂວັນ/.test(d) ? 'ຂອງຂວັນ/ງານສັງຄົມ'
    : /accs?ident|\blod\b|bmw/.test(d) ? 'ລົດ' : /card|kard/.test(d) ? 'ບັດ' : /water|ນ້ຳ/.test(d) ? 'ຄ່າເຮືອນ/ນ້ຳ/ໄຟ' : 'ໃຊ້ຈ່າຍປະຈຳວັນ';
  return cats.find(c => c.type === x.type && c.name === pick && !c.hidden)?.id || null;
}
let parsed = null;
function drawNotes() {
  const text = $('notes').value;
  if (!text.trim()) { parsed = null; $('preview').innerHTML = ''; $('importBtn').disabled = true; return; }
  parsed = parseNotes(text, { year: +$('nYear').value || new Date().getFullYear(), date: ui.mode === 'day' ? ui.date : today(), acc: $('nAcc').value, type: $('nType').value });
  const { items, warnings, skipped } = parsed;
  const sig = t => [t.date, t.type, t.acc, t.cur, t.amt, t.desc].join('|'), have = new Set(txs.map(sig));
  const dup = items.filter(x => have.has(sig(x))).length;
  const sums = {};
  for (const x of items) sums[x.type + '|' + x.cur] = (sums[x.type + '|' + x.cur] || 0) + x.amt;
  const box = (title, n, html, open) => n ? `<details ${open ? 'open' : ''}><summary>${title} (${n})</summary>${html}</details>` : '';
  $('preview').innerHTML = `<p><b>ອ່ານໄດ້ ${items.length} ລາຍການ</b></p>
    ${dup ? `<p class="err">${dup} ລາຍການຄືກັນກັບທີ່ມີຢູ່ແລ້ວ. ອາດເຄີຍນຳເຂົ້າມາກ່ອນ.</p>` : ''}
    <dl class="sums">${Object.entries(sums).map(([k, n]) => { const [t, c] = k.split('|'); return `<dt>${TYPE[t]}</dt><dd>${money(n, c)}</dd>`; }).join('')}</dl>`
    + box('ຍອດທີ່ບວກບໍ່ກົງ', warnings.length, warnings.map(w => `<p class="nl">${esc(w.line)}<small>ຈົດ ${money(w.said, w.cur)}, ບວກໄດ້ ${money(w.got, w.cur)}</small></p>`).join(''), true)
    + box('ແຖວທີ່ບໍ່ນຳເຂົ້າ', skipped.length, skipped.map(k => `<p class="nl">${esc(k.line)}<small>${k.why}</small></p>`).join(''))
    + box('ລາຍການທັງໝົດ', items.length, items.map(x => `<p class="nl">${x.date.split('-').reverse().join('/')} ${ACC[x.acc]} ${TYPE[x.type]} ${money(x.amt, x.cur)}<small>${esc(x.desc || '')}${x.undated ? ' (ບໍ່ມີວັນທີ: ໃຊ້ທ້າຍເດືອນ)' : ''}</small></p>`).join(''), items.length <= 12);
  $('importBtn').disabled = !items.length;
  $('importBtn').textContent = `ບັນທຶກ ${items.length} ລາຍການ`;
}
$('openNotes').onclick = () => {
  $('nYear').value = new Date().getFullYear(); $('nAcc').value = ui.acc || meta.lastAcc || 'BCEL';
  drawNotes(); $('noteDlg').showModal(); $('notes').focus();
};
['notes', 'nYear', 'nAcc', 'nType'].forEach(i => { $(i).oninput = drawNotes; });
$('importBtn').onclick = guard(async () => {
  const at = Date.now();
  const list = parsed.items.map(({ lottery, undated, ...x }, i) => ({ ...x, id: newId(), catId: guessCat({ ...x, lottery }), at: at + i }));
  const lastDate = list.map(t => t.date).sort().at(-1);
  if (new Set(list.map(t => t.date)).size > 1) ui.mode = 'month';
  ui.date = lastDate; ui.acc = ''; if (!list.some(t => t.cur === ui.cur)) ui.cur = list[0].cur;
  await addMany(list, `ບັນທຶກ ${list.length} ລາຍການແລ້ວ`);
  $('notes').value = ''; $('noteDlg').close();
});

// ---------- ປຸ່ມຕ່າງໆ ----------
$('accs').onclick = e => { const a = e.target.dataset.acc; if (a !== undefined) { ui.acc = a; render(); } };
$('list').addEventListener('toggle', e => { ui.catOpen = e.target.open; }, true);
$('add').onclick = () => openTx();
$('openSettings').onclick = () => { drawSettings(); $('setDlg').showModal(); };
document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('curs').onclick = e => { const b = e.target.closest('button'); if (b) { ui.cur = b.dataset.cur; render(); } };
$('modes').onclick = e => { const m = e.target.dataset.mode; if (m) { ui.mode = m; render(); } };
$('label').onclick = () => { ui.date = today(); render(); };
$('q').oninput = e => { ui.q = e.target.value; render(); };
function move(n) {
  const d = parseDate(ui.date);
  if (ui.mode === 'day') d.setDate(d.getDate() + n);
  else { d.setDate(1); ui.mode === 'month' ? d.setMonth(d.getMonth() + n) : d.setFullYear(d.getFullYear() + n); }
  ui.date = iso(d); render();
}
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);
$('list').onclick = e => {
  const b = e.target.closest('.item'); if (!b) return;
  if (b.dataset.month) { ui.mode = 'month'; ui.date = b.dataset.month + '-01'; render(); }
  else openTx(txs.find(t => t.id === b.dataset.id));
};
// ຖ້າເປີດແອັບຄ້າງຂ້າມຄືນ ໃຫ້ຍ້າຍໄປມື້ໃໝ່
let seen = today();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || seen === today()) return;
  if (ui.date === seen) ui.date = today();
  seen = today(); render();
});

async function seed() {
  if (meta.seeded === 2 && cats.some(c => c.type === 'saving')) return;
  const add = DEFAULT_CATS.filter(([t, n]) => !cats.some(c => c.type === t && c.name === n)).map(([type, name]) => ({ id: newId(), type, name, order: DEFAULT_CATS.findIndex(x => x[0] === type && x[1] === name) }));
  await write((_, c, m) => { add.forEach(x => c.put(x)); m.put({ key: 'seeded', value: 2 }); });
  cats.push(...add); meta.seeded = 2;
}
try {
  db = await openDb(); await load();
  await seed();
  render();
} catch (e) {
  console.error(e);
  $('list').innerHTML = '<p class="empty">ເປີດບ່ອນເກັບຂໍ້ມູນບໍ່ໄດ້. ກະລຸນາອອກຈາກໂໝດສ່ວນຕົວ ແລ້ວເປີດໃໝ່.</p>';
  $('add').disabled = true;
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
