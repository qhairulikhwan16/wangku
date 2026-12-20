// WangKu – storan setempat yang disulitkan (IndexedDB + Web Crypto AES-GCM 256)
// Kunci data rawak dibalut (wrap) oleh kunci terbitan kata laluan (PBKDF2-SHA256)
// dan, jika diaktifkan, oleh kunci terbitan PIN.

const DB_NAME = 'wangku';
const STORE = 'kv';
const ITER = 310000;
const enc = new TextEncoder();
const dec = new TextDecoder();

let dbp;
function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}
function tx(mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => res(req && req.result);
    t.onerror = () => rej(t.error);
  }));
}
export const kvGet = k => tx('readonly', s => s.get(k));
export const kvSet = (k, v) => tx('readwrite', s => s.put(v, k));
export const kvDel = k => tx('readwrite', s => s.delete(k));
export const kvClear = () => tx('readwrite', s => s.clear());

const rand = n => crypto.getRandomValues(new Uint8Array(n));

async function kek(secret, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey']);
}

async function wrap(dataKey, secret) {
  const salt = rand(16), iv = rand(12);
  const k = await kek(secret, salt);
  const wrapped = await crypto.subtle.wrapKey('raw', dataKey, k, { name: 'AES-GCM', iv });
  return { salt, iv, wrapped };
}

async function unwrap(w, secret) {
  const k = await kek(secret, w.salt);
  return crypto.subtle.unwrapKey('raw', w.wrapped, k, { name: 'AES-GCM', iv: w.iv },
    { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

// Kunci untuk pelayan: diterbitkan berasingan supaya kata laluan sebenar tidak keluar dari peranti.
export async function authKey(email, password) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode('wangku-auth|' + email.trim().toLowerCase()), iterations: 150000, hash: 'SHA-256' },
    base, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}

let KEY = null;
export const isUnlocked = () => !!KEY;
export const lock = () => { KEY = null; };

export async function hasVault() {
  return !!(await kvGet('wrapP') || await kvGet('devKey'));
}
export async function hasPassword() { return !!(await kvGet('wrapP')); }
// Mod satu-tekan: kunci data disimpan dalam peranti (tiada PIN/kata laluan)
export async function isOpenDevice() { return !!(await kvGet('devKey')); }
export async function createDeviceVault(data) {
  KEY = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  await kvSet('devKey', KEY);
  await save(data);
}
export async function unlockDevice() {
  KEY = await kvGet('devKey');
  return load();
}
export async function keepOpen() { if (KEY) await kvSet('devKey', KEY); }
export async function setPassword(pw) {
  if (!KEY) throw new Error('Terkunci');
  await kvSet('wrapP', await wrap(KEY, pw));
}
export async function verifyPassword(pw) {
  const w = await kvGet('wrapP');
  try { await unwrap(w, pw); return true; } catch { return false; }
}

export async function createVault(password, data) {
  KEY = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  await kvSet('wrapP', await wrap(KEY, password));
  await kvDel('wrapN');
  await kvDel('devKey');
  await save(data);
}

export async function unlockWithPassword(password) {
  const w = await kvGet('wrapP');
  try { KEY = await unwrap(w, password); } catch { throw new Error('Kata laluan salah'); }
  const pin = await kvGet('wrapN');
  if (pin && pin.fails) { pin.fails = 0; await kvSet('wrapN', pin); }
  return load();
}

export async function hasPin() { return !!(await kvGet('wrapN')); }

export async function unlockWithPin(pin) {
  const w = await kvGet('wrapN');
  if (!w) throw new Error('PIN belum ditetapkan');
  if (w.until && Date.now() < w.until) throw new Error(`Terlalu banyak cubaan. Cuba lagi dalam ${Math.ceil((w.until - Date.now()) / 1000)} saat.`);
  try {
    KEY = await unwrap(w, 'pin:' + pin);
  } catch {
    w.fails = (w.fails || 0) + 1;
    if (w.fails >= 5) {
      if (await kvGet('wrapP')) {
        await kvDel('wrapN');
        throw new Error('PIN salah 5 kali. PIN dipadam — sila guna kata laluan.');
      }
      // tiada kata laluan: jangan padam (data akan hilang), sekat sementara
      w.lockouts = (w.lockouts || 0) + 1;
      w.until = Date.now() + 30000 * 2 ** Math.min(6, w.lockouts - 1);
      w.fails = 0;
      await kvSet('wrapN', w);
      throw new Error(`PIN salah 5 kali. Cuba lagi dalam ${Math.round((w.until - Date.now()) / 1000)} saat.`);
    }
    await kvSet('wrapN', w);
    throw new Error(`PIN salah (${5 - w.fails} cubaan lagi)`);
  }
  w.fails = 0; w.lockouts = 0; w.until = 0; await kvSet('wrapN', w);
  return load();
}

export async function setPin(pin) {
  if (!KEY) throw new Error('Terkunci');
  await kvSet('wrapN', { ...(await wrap(KEY, 'pin:' + pin)), fails: 0 });
  await kvDel('devKey'); // kini perlukan PIN untuk buka
}
export async function removePin() {
  await kvDel('wrapN');
  if (!(await kvGet('wrapP')) && KEY) await kvSet('devKey', KEY);
}

export async function changePassword(oldPw, newPw) {
  const w = await kvGet('wrapP');
  try { await unwrap(w, oldPw); } catch { throw new Error('Kata laluan semasa salah'); }
  await kvSet('wrapP', await wrap(KEY, newPw));
}

export async function save(data) {
  if (!KEY) throw new Error('Terkunci');
  const iv = rand(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, KEY, enc.encode(JSON.stringify(data)));
  await kvSet('vault', { iv, ct });
}

export async function load() {
  const v = await kvGet('vault');
  if (!v) return null;
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.iv }, KEY, v.ct);
  return JSON.parse(dec.decode(pt));
}

// Resit: gambar disulitkan & disimpan dalam peranti sahaja
export async function saveReceipt(id, blob) {
  const iv = rand(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, KEY, await blob.arrayBuffer());
  await kvSet('r:' + id, { iv, ct, type: blob.type });
}
export async function loadReceipt(id) {
  const v = await kvGet('r:' + id);
  if (!v) return null;
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.iv }, KEY, v.ct);
  return new Blob([pt], { type: v.type });
}
export const deleteReceipt = id => kvDel('r:' + id);

export async function wipe() {
  KEY = null;
  await kvClear();
}
