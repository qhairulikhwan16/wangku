// WangKu – backup disulitkan ke Google Drive pengguna sendiri (folder tersembunyi appDataFolder)
// Data disulitkan dalam telefon dengan kata laluan backup SEBELUM dihantar; Google & pembangun tidak boleh membacanya.
import { GOOGLE_CLIENT_ID } from './config.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const FILE = 'wangku-backup.json';
const API = 'https://www.googleapis.com';
const ITER = 310000;
const enc = new TextEncoder(), dec = new TextDecoder();

let token = null, tokenExp = 0, gisLoaded = null;

export const configured = () => !!GOOGLE_CLIENT_ID;
export const hasToken = () => token && Date.now() < tokenExp - 60000;

function loadGis() {
  if (gisLoaded) return gisLoaded;
  gisLoaded = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = res; s.onerror = () => { gisLoaded = null; rej(new Error('Gagal memuatkan Google. Semak internet.')); };
    document.head.appendChild(s);
  });
  return gisLoaded;
}

export async function signIn(hint) {
  if (!configured()) throw new Error('Backup Google belum dikonfigurasi oleh pemilik app.');
  await loadGis();
  return new Promise((res, rej) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: SCOPE, login_hint: hint || undefined,
      callback: r => {
        if (r.error) return rej(new Error('Log masuk Google dibatalkan'));
        token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
        res(true);
      },
      error_callback: () => rej(new Error('Log masuk Google dibatalkan')),
    });
    client.requestAccessToken({ prompt: hint ? '' : 'select_account' });
  });
}

async function gfetch(path, opts = {}) {
  const r = await fetch(API + path, { ...opts, headers: { Authorization: 'Bearer ' + token, ...(opts.headers || {}) } });
  if (r.status === 401) { token = null; throw new Error('Sesi Google tamat. Tekan backup sekali lagi.'); }
  if (!r.ok) throw new Error('Google Drive ralat ' + r.status);
  return r;
}

async function findFile() {
  const q = encodeURIComponent(`name='${FILE}'`);
  const j = await (await gfetch(`/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime,size)`)).json();
  return j.files?.[0] || null;
}

export async function userEmail() {
  try { const j = await (await gfetch('/drive/v3/about?fields=user(emailAddress)')).json(); return j.user?.emailAddress || ''; } catch { return ''; }
}

// ------------------------------------------------------------- penyulitan
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function deriveKey(pass, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, 256);
  return { key: b64(bits), salt: b64(salt) };
}
async function aes(keyB64) { return crypto.subtle.importKey('raw', unb64(keyB64), 'AES-GCM', false, ['encrypt', 'decrypt']); }

export async function backup(data, kb) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(kb.key), enc.encode(JSON.stringify(data)));
  const body = JSON.stringify({ app: 'WangKu', v: 1, salt: kb.salt, iv: b64(iv), ct: b64(ct), at: new Date().toISOString() });
  const f = await findFile();
  if (f) {
    await gfetch(`/upload/drive/v3/files/${f.id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
  } else {
    const boundary = 'wk' + Math.random().toString(36).slice(2);
    const meta = JSON.stringify({ name: FILE, parents: ['appDataFolder'], mimeType: 'application/json' });
    const multipart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
    await gfetch('/upload/drive/v3/files?uploadType=multipart', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body: multipart });
  }
  return Date.now();
}

export async function remoteInfo() {
  const f = await findFile();
  return f ? { at: f.modifiedTime } : null;
}

export async function restore(pass) {
  const f = await findFile();
  if (!f) throw new Error('Tiada backup WangKu dalam akaun Google ini.');
  const j = await (await gfetch(`/drive/v3/files/${f.id}?alt=media`)).json();
  const kb = await deriveKey(pass, j.salt);
  let pt;
  try { pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(j.iv) }, await aes(kb.key), unb64(j.ct)); }
  catch { throw new Error('Kata laluan backup salah'); }
  return { data: JSON.parse(dec.decode(pt)), kb };
}
