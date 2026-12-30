// db.js — ເກັບຂໍ້ມູນໃນເຄື່ອງດ້ວຍ IndexedDB. ທຸກຢ່າງຢູ່ໃນ S (memory) ແລະ ຂຽນລົງ DB ພ້ອມກັນ
import { fromBudget, limitFromBudget } from './goals.js';
export const STORES = ['tx', 'acc', 'cat', 'rule', 'carry', 'rec', 'meta'];
export const S = { tx: [], acc: [], cat: [], rule: [], carry: [], rec: [], meta: {} };
// ຊື່ສະເພາະ: ທຸກເວັບໃນ <ຊື່>.github.io ໃຊ້ບ່ອນເກັບຂໍ້ມູນຮ່ວມກັນ, ຊື່ທົ່ວໄປຈຶ່ງອາດຕຳກັບແອັບອື່ນ
const DB = 'banxi-ledger-pwa';
let db;

const ACC = [['bcel', 'BCEL'], ['jdb', 'JDB'], ['cash', 'ເງິນສົດ'], ['easygold', 'Easygold', 1], ['wallet', 'BCEL Wallet', 1]];
const CAT = {
  out: [['none', 'ບໍ່ລະບຸ'], ['food', 'ອາຫານ'], ['drink', 'ເຄື່ອງດື່ມ'], ['water', 'ນ້ຳ'], ['card', 'ບັດ'], ['car', 'ລົດ'], ['fuel', 'ນ້ຳມັນ'], ['golf', 'ກອລ໌ຟ'],
    ['gift', 'ຂອງຂວັນ ແລະ ງານ'], ['family', 'ຄອບຄົວ'], ['stock', 'ຊື້ເຄື່ອງມາຂາຍ'], ['shop', 'ຊື້ເຄື່ອງ'], ['study', 'ການຮຽນ'], ['health', 'ສຸຂະພາບ'],
    ['travel', 'ເດີນທາງ'], ['merit', 'ທຳບຸນ'], ['invest', 'ລົງທຶນ'], ['fee', 'ຄ່າທຳນຽມ'], ['oout', 'ອື່ນໆ']],
  in: [['inone', 'ບໍ່ລະບຸ'], ['salary', 'ເງິນເດືອນ'], ['lottery', 'ຂາຍຫວຍ'], ['bonus', 'ໂບນັດຫວຍ'], ['sell', 'ຂາຍເຄື່ອງ'], ['margin', 'ສ່ວນຕ່າງ'], ['ot', 'ລ່ວງເວລາ'],
    ['job', 'ວຽກເສີມ'], ['given', 'ໄດ້ຮັບໃຫ້'], ['oin', 'ອື່ນໆ']]
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });

export async function open() {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
  db = await wrap(r);
  await load();
  if (!S.meta.init) await fromV1().catch(e => console.warn('v1', e));
  if (!S.meta.init) {
    await putMany('acc', ACC.map(([id, name, save], i) => ({ id, name, save: !!save, n: i })));
    await putMany('cat', ['out', 'in'].flatMap(k => CAT[k].map(([id, name], i) => ({ id, name, kind: k, n: i }))));
    await setMeta('init', 1);
  }
  await upgrade();
  const old = Date.now() - 30 * 864e5;                       // ລຶບຖາວອນຫຼັງ 30 ວັນ
  for (const t of S.tx.filter(t => t.del && t.del < old)) await remove('tx', t.id);
  navigator.storage?.persist?.().catch(() => {});
}
// ຂໍ້ມູນຈາກເວີຊັນ ຫຼື backup ເກົ່າ: ເພີ່ມສິ່ງທີ່ຂາດ, ບໍ່ລຶບຂອງເກົ່າ
async function upgrade() { const g = !S.meta.goals && fromBudget(S.meta.budget); if (g) await setMeta('goals', g); const l = !S.meta.limits && limitFromBudget(S.meta.budget); if (l) await setMeta('limits', l); }
// ເວີຊັນ 1.0 ເກັບໄວ້ໃນ DB ຊື່ 'banxi': ສຳເນົາມາເທື່ອດຽວ, ບໍ່ແຕະຕ້ອງຂອງເກົ່າ
async function fromV1() {
  if (!(await indexedDB.databases?.())?.some(x => x.name === 'banxi')) return;
  const old = await wrap(indexedDB.open('banxi'));
  try {
    if (!STORES.every(s => old.objectStoreNames.contains(s))) return;          // ແມ່ນແອັບອື່ນ
    const t = old.transaction(STORES), all = await Promise.all(STORES.map(s => wrap(t.objectStore(s).getAll())));
    if (!all[STORES.indexOf('meta')].some(m => m.id === 'init')) return;
    const w = db.transaction(STORES, 'readwrite');
    STORES.forEach((s, i) => all[i].forEach(o => w.objectStore(s).put(o)));
    await done(w); await load();
  } finally { old.close(); }
}
async function load() {
  const t = db.transaction(STORES);
  const all = await Promise.all(STORES.map(s => wrap(t.objectStore(s).getAll())));
  STORES.forEach((s, i) => { S[s] = s === 'meta' ? Object.fromEntries(all[i].map(m => [m.id, m.v])) : all[i]; });
  for (const s of ['acc', 'cat']) S[s].sort((a, b) => (a.n ?? 99) - (b.n ?? 99));
}
// ຂຽນ ແລະ ລຶບຫຼາຍ store ໃນ transaction ດຽວ: ສຳເລັດໝົດ ຫຼື ບໍ່ປ່ຽນຫຍັງເລີຍ. puts = { tx: [..] }, dels = { tx: [id] }
export async function writeAll(puts, dels = {}) {
  const t = db.transaction([...new Set([...Object.keys(puts), ...Object.keys(dels)])], 'readwrite'), fin = done(t);
  try {
    for (const s in puts) puts[s].forEach(o => t.objectStore(s).put(o));
    for (const s in dels) dels[s].forEach(id => t.objectStore(s).delete(id));
  } catch (e) { fin.catch(() => {}); try { t.abort(); } catch {} throw e; }   // ບໍ່ abort = ສ່ວນທີ່ຂຽນໄປແລ້ວຈະຄ້າງຢູ່
  await fin;
  for (const s in puts) for (const o of puts[s]) { const i = S[s].findIndex(x => x.id === o.id); i < 0 ? S[s].push(o) : S[s][i] = o; }
  for (const s in dels) S[s] = S[s].filter(x => !dels[s].includes(x.id));
}
export const putMany = (store, list) => writeAll({ [store]: list });
export const put = async (store, o) => { o.id ||= uid(); await putMany(store, [o]); return o; };
export async function remove(store, id) {
  const t = db.transaction(store, 'readwrite'); t.objectStore(store).delete(id); await done(t);
  S[store] = S[store].filter(x => x.id !== id);
}
export async function setMeta(id, v) {
  const t = db.transaction('meta', 'readwrite'); t.objectStore('meta').put({ id, v }); await done(t); S.meta[id] = v;
}
export const get = (store, id) => S[store].find(x => x.id === id);
export const nameOf = (store, id) => get(store, id)?.name || '';

/* ---------- backup ---------- */
export const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
export const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function derive(pass, salt, bits) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, bits ? ['deriveBits'] : ['deriveKey']);
  const p = { name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' };
  return bits ? new Uint8Array(await crypto.subtle.deriveBits(p, k, 256)) : crypto.subtle.deriveKey(p, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function hashPin(pin, salt = b64(crypto.getRandomValues(new Uint8Array(16)))) { return { salt, h: b64(await derive(pin, un64(salt), true)) }; }

export async function exportBackup(pass) {
  const data = Object.fromEntries(STORES.map(s => [s, S[s]]));
  data.meta = { ...S.meta }; delete data.meta.pin; delete data.meta.face;   // ລັອກເປັນຂອງເຄື່ອງນີ້ເທົ່ານັ້ນ
  const body = JSON.stringify(data);
  if (!pass) return JSON.stringify({ app: 'banxi', v: 1, data });
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derive(pass, salt), new TextEncoder().encode(body));
  return JSON.stringify({ app: 'banxi', v: 1, enc: true, salt: b64(salt), iv: b64(iv), body: b64(new Uint8Array(enc)) });
}
export async function readBackup(text, pass) {
  let j; try { j = JSON.parse(text); } catch { throw Error('ໄຟລ໌ນີ້ບໍ່ແມ່ນ backup ຂອງແອັບ'); }
  if (j.app !== 'banxi') throw Error('ໄຟລ໌ນີ້ບໍ່ແມ່ນ backup ຂອງແອັບ');
  if (!j.enc) return j.data;
  if (!pass) return null;                                   // ຕ້ອງການລະຫັດ
  try {
    const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(j.iv) }, await derive(pass, un64(j.salt)), un64(j.body));
    return JSON.parse(new TextDecoder().decode(raw));
  } catch { throw Error('ລະຫັດບໍ່ຖືກຕ້ອງ'); }
}
export async function restore(data, replace) {
  if (!Array.isArray(data?.tx)) throw Error('ໄຟລ໌ backup ບໍ່ສົມບູນ');
  const { pin, face } = S.meta, t = db.transaction(STORES, 'readwrite');
  for (const s of STORES) {
    const o = t.objectStore(s);
    if (replace && (s === 'meta' || Array.isArray(data[s]))) o.clear();
    if (s === 'meta') Object.entries({ ...data.meta, init: 1, ...(pin && { pin }), face: (pin && face) || null }).forEach(([id, v]) => o.put({ id, v }));
    else (data[s] || []).forEach(x => x && x.id && o.put(x));
  }
  await done(t); await load(); await upgrade();
}
export async function wipe() {
  db.close(); await wrap(indexedDB.deleteDatabase(DB));
  if (!(await indexedDB.databases?.())?.some(x => x.name === 'banxi')) return;   // ລຶບສຳເນົາ 1.0 ນຳ, ຖ້າແມ່ນຂອງແອັບນີ້
  const old = await wrap(indexedDB.open('banxi')), mine = STORES.every(s => old.objectStoreNames.contains(s)); old.close();
  if (mine) await wrap(indexedDB.deleteDatabase('banxi'));
}
