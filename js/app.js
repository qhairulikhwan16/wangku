import * as V from './vault.js';
import * as M from './data.js';
import * as G from './gdrive.js';
import * as S from './studio.js';
import * as A from './automate.js';

const APP_NAME = 'WangKu';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.getElementById('root');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let D = null;
const ui = {
  view: 'home',
  month: M.curMonth(),
  f: { q: '', type: '', acc: '', cat: '' },
  sync: 'idle',
  syncMsg: '',
  planTab: 'analitik',
  studioTab: 'wrapped',
  autoTab: 'inbox',
  privacy: localStorage.getItem('wk_privacy') === '1',
  calc: { init: 1000, monthly: 300, rate: 5.5, years: 15, retireExp: 3000, nisab: 29000, extraDebt: 200, testPrice: 250 },
  split: { total: 120, people: 4, sst: true, svc: true, place: 'Makan Bersama' },
};
let deferredInstall = null;

// ======================================================================= tema & privasi
const THEMES = [
  { id: 'aurora', name: 'Aurora Obsidian', meta: '#070B19', swatch: 'linear-gradient(135deg,#060916,#1E1B4B 55%,#00E5A0)' },
  { id: 'emerald', name: 'Cyber Emerald', meta: '#04100D', swatch: 'linear-gradient(135deg,#030D0A,#064E3B 55%,#FBBF24)' },
  { id: 'prism', name: 'Prism Crystal', meta: '#EEF2FF', swatch: 'linear-gradient(135deg,#EEF2FF,#BAE6FD 55%,#DDD6FE)' },
];

function applyTheme(id) {
  const t = THEMES.find(x => x.id === id) || THEMES[0];
  document.documentElement.setAttribute('data-theme', t.id);
  const m = $('meta[name="theme-color"]');
  if (m) m.setAttribute('content', t.meta);
  localStorage.setItem('wk_theme', t.id);
}
function applyPrivacy() {
  document.body.classList.toggle('privacy', !!ui.privacy);
  localStorage.setItem('wk_privacy', ui.privacy ? '1' : '0');
}
function applyLargeText(on) {
  document.documentElement.classList.toggle('large-text', !!on);
  localStorage.setItem('wk_large', on ? '1' : '0');
}
applyTheme(localStorage.getItem('wk_theme') || 'aurora');
applyPrivacy();
applyLargeText(localStorage.getItem('wk_large') === '1');

// ======================================================================= input suara BM (Web Speech API)
let activeRec = null;
function startVoice(onTranscript, btnEl) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Pelayar ini tidak menyokong input suara. Guna Chrome/Edge/Safari.', 'warn');
  if (activeRec) { try { activeRec.stop(); } catch {} activeRec = null; return; }
  const rec = new SR();
  rec.lang = 'ms-MY';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  activeRec = rec;
  if (btnEl) btnEl.classList.add('rec');
  toast('🎙️ Sedang mendengar… sebut cth: "Makan lima belas ringgit TnG"');
  rec.onresult = e => {
    const raw = e.results?.[0]?.[0]?.transcript || '';
    const cleaned = A.parseSpokenMalay(raw);
    if (cleaned) onTranscript(cleaned, raw);
  };
  rec.onerror = e => {
    if (e.error !== 'aborted') toast('Tidak dapat dengar suara (' + e.error + '). Cuba lagi.', 'warn');
  };
  rec.onend = () => {
    activeRec = null;
    if (btnEl) btnEl.classList.remove('rec');
  };
  try { rec.start(); } catch { activeRec = null; if (btnEl) btnEl.classList.remove('rec'); }
}

// ======================================================================= ikon SVG
const IC = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  plan: '<circle cx="12" cy="12" r="9"/><path d="m16.2 7.8-2 6.4-6.4 2 2-6.4z"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M12 21 8 9l4-6 4 6z"/>',
  spark: '<path d="m12 3 1.9 5.3L19 10.2l-5.1 1.9L12 17.4l-1.9-5.3L5 10.2l5.1-1.9z"/><path d="M5 3v4M3 5h4M19 17v4M17 19h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.94 17.94A10.1 10.1 0 0 1 12 19c-6.5 0-10-7-10-7a18.4 18.4 0 0 1 5.06-5.94M9.9 4.24A9.1 9.1 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  palette: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.68 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9z"/>',
};
const icon = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n] || ''}</svg>`;

// ======================================================================= utiliti UI
function toast(msg, kind = '') {
  $$('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3400);
}

function sheet(title, body, onMount) {
  closeSheet();
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><h3><span>${title}</span><button class="x" data-close aria-label="Tutup">×</button></h3>${body}</div>`;
  o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-close]')) closeSheet(); });
  document.body.appendChild(o);
  onMount && onMount(o.querySelector('.sheet'));
  return o;
}
function closeSheet() { $$('.overlay').forEach(o => o.remove()); }

function confirmBox(msg, okLabel = 'Ya, teruskan', danger = true) {
  return new Promise(res => {
    sheet('Pengesahan', `<p>${msg}</p><div class="actions"><button class="btn" data-close>Batal</button><button class="btn ${danger ? 'danger' : 'primary'}" id="cOk">${okLabel}</button></div>`, s => {
      $('#cOk', s).onclick = () => { closeSheet(); res(true); };
      s.closest('.overlay').addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target.classList.contains('overlay')) res(false); });
    });
  });
}

const opt = (list, sel, ph) => (ph ? `<option value="">${ph}</option>` : '') + list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`).join('');
const num = v => M.r2(parseFloat(String(v).replace(',', '.')) || 0);
function checkUrl(url) {
  if (!url) return '';
  if (/docs\.google\.com\/spreadsheets/.test(url)) return 'Itu link Google Sheet biasa. Perlukan "Web app URL" dari Apps Script (Deploy → Manage deployments), bentuknya https://script.google.com/macros/s/…/exec';
  if (!/^https:\/\/script\.google\.com\//.test(url)) return 'URL mesti bermula dengan https://script.google.com/macros/s/ dan berakhir /exec';
  if (/\/dev\/?$/.test(url)) return 'URL berakhir /dev ialah URL ujian dan tidak boleh digunakan. Guna "Web app URL" yang berakhir /exec (Deploy → New deployment).';
  if (!/\/exec\/?$/.test(url.split('?')[0])) return 'URL mesti berakhir dengan /exec. Salin "Web app URL" sepenuhnya.';
  return '';
}
const formData = f => Object.fromEntries(new FormData(f).entries());
const download = (name, content, type) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
let clipClearTimer = null;
async function copySecret(text, okMsg = 'Disalin ✓ (papan keratan dipadam automatik dalam 30 saat)') {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMsg);
    clearTimeout(clipClearTimer);
    clipClearTimer = setTimeout(() => { navigator.clipboard.writeText('').catch(() => {}); }, 30000);
  } catch { toast('Tidak dapat menyalin automatik', 'warn'); }
}
const nativePlugin = () => window.Capacitor?.Plugins?.WangKuSecurity || null;
function ensureShieldEl() {
  let el = $('#privacyShield');
  if (!el) {
    el = document.createElement('div');
    el.id = 'privacyShield';
    el.innerHTML = `<div class="brand" style="font-size:26px"><span class="logo">RM</span><span>${APP_NAME}</span></div><div class="small muted">🛡️ Skrin dilindungi Tirai Privasi</div>`;
    document.body.appendChild(el);
  }
  return el;
}
function setShield(on) {
  if (!D?.settings?.privacyShield) return;
  ensureShieldEl().classList.toggle('on', !!on);
}

// ======================================================================= simpan & segerak
let syncTimer = null;
async function commit(msg) {
  D.sync.dirty = true;
  await V.save(D);
  if (msg) toast(msg);
  render();
  if (D.sync.url && D.sync.token) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => syncNow(), 2500);
  }
  scheduleGBackup();
}

// ---------------- backup Google Drive
let gTimer = null, gBusy = false;
const gPayload = () => { const { sync, gbackup, ...rest } = D; return rest; };
function scheduleGBackup() {
  if (!D?.gbackup?.key || !G.hasToken()) return;
  clearTimeout(gTimer);
  gTimer = setTimeout(() => gBackupNow(true), 5000);
}
async function gBackupNow(silent) {
  if (!D?.gbackup?.key || gBusy) return;
  gBusy = true;
  try {
    if (!G.hasToken()) await G.signIn(D.gbackup.email);
    await G.backup(gPayload(), D.gbackup);
    D.gbackup.lastAt = Date.now();
    await V.save(D);
    if (!silent) toast('Backup ke Google Drive ✓');
    if (ui.view === 'backup') render();
  } catch (e) { if (!silent) toast(e.message, 'bad'); }
  gBusy = false;
}
function askBackupPass(create) {
  return new Promise(res => {
    sheet(create ? 'Cipta kata laluan backup' : 'Kata laluan backup', `<form id="bpF">
      <p class="small muted" style="margin-top:0">${create ? 'Backup disulitkan dengan kata laluan ini sebelum dihantar ke Google Drive anda. Google dan pembangun app <b>tidak boleh</b> membukanya. Anda perlukannya untuk pulihkan data di telefon baharu.' : 'Masukkan kata laluan backup yang anda cipta semasa menghidupkan backup.'}</p>
      <label class="f"><span>Kata laluan backup${create ? ' (min 8 aksara)' : ''}</span><input class="input" type="password" name="p" minlength="${create ? 8 : 1}" required autocomplete="${create ? 'new-password' : 'current-password'}"></label>
      ${create ? '<label class="f"><span>Sahkan</span><input class="input" type="password" name="p2" required autocomplete="new-password"></label><div class="info-box tiny">⚠️ Simpan kata laluan ini di tempat selamat. Jika hilang, backup tidak dapat dibuka oleh sesiapa.</div>' : ''}
      <div id="bpErr"></div><button class="btn block primary">Teruskan</button></form>`, s => {
      const f = $('#bpF', s);
      s.closest('.overlay').addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target.classList.contains('overlay')) res(null); });
      f.onsubmit = e => {
        e.preventDefault();
        if (create && f.p.value !== f.p2.value) { $('#bpErr', s).innerHTML = '<div class="err-box">Pengesahan tidak sepadan</div>'; return; }
        const v = f.p.value; closeSheet(); res(v);
      };
    });
  });
}
async function enableGBackup() {
  try {
    await G.signIn();
    const email = await G.userEmail();
    const info = await G.remoteInfo();
    if (info && !(await confirmBox(`Akaun ${esc(email)} sudah ada backup WangKu (${new Date(info.at).toLocaleString('ms-MY')}). Teruskan akan tulis ganti backup itu dengan data telefon ini.`, 'Tulis ganti'))) return;
    const pass = await askBackupPass(true); if (!pass) return;
    toast('Menyediakan penyulitan…');
    const kb = await G.deriveKey(pass);
    D.gbackup = { ...kb, email, lastAt: 0 };
    await V.save(D);
    await gBackupNow();
  } catch (e) { toast(e.message, 'bad'); }
}
async function restoreFromGoogle() {
  try {
    await G.signIn();
    const email = await G.userEmail();
    const info = await G.remoteInfo();
    if (!info) throw new Error(`Tiada backup WangKu dalam ${email || 'akaun ini'}.`);
    const pass = await askBackupPass(false); if (!pass) return;
    toast('Memulihkan…');
    const { data, kb } = await G.restore(pass);
    return { data, gbackup: { ...kb, email, lastAt: Date.parse(info.at) } };
  } catch (e) { toast(e.message, 'bad'); }
}

async function api(action, body = {}, url = D?.sync.url) {
  if (!url) throw new Error('URL Google Sheet belum ditetapkan');
  let r;
  try {
    r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, ...body }), redirect: 'follow' });
  } catch {
    if (!navigator.onLine) throw new Error('Tiada internet. Cuba lagi bila talian ada.');
    throw new Error('Tiada sambungan ke Google Sheet. Semak URL /exec & akses "Anyone".');
  }
  let j;
  try { j = await r.json(); } catch { throw new Error('Respons Google Sheet tidak sah.'); }
  if (!j.ok) throw new Error(j.error || 'Ralat pelayan');
  return j;
}

async function authed(action, body = {}) {
  try {
    return await api(action, { ...body, token: D.sync.token });
  } catch (e) {
    if (e.message !== 'SESI_TAMAT' || !D.sync.authKey) throw e;
    const j = await api('login', { email: D.sync.email, authKey: D.sync.authKey });
    D.sync.token = j.token;
    await V.save(D);
    return api(action, { ...body, token: D.sync.token });
  }
}

function setSync(state, msg = '') { ui.sync = state; ui.syncMsg = msg; const c = $('#syncChip'); if (c) c.outerHTML = syncChip(); }

async function syncNow(force = false) {
  if (!D.sync.url || !D.sync.token) return;
  if (!navigator.onLine) { setSync('warn', 'Luar talian'); return; }
  setSync('busy', 'Menyegerak…');
  try {
    const j = await authed('push', { data: M.forSheet(D), baseRev: D.sync.rev, force });
    if (j.conflict) { setSync('warn', 'Konflik data'); return resolveConflict(); }
    D.sync.rev = j.rev; D.sync.dirty = false; D.sync.lastSync = Date.now();
    if (j.sheetUrl) D.sync.sheetUrl = j.sheetUrl;
    await V.save(D);
    setSync('ok');
  } catch (e) { setSync('err', e.message); }
}

async function pullRemote(silent = true) {
  if (!D.sync.url || !D.sync.token || !navigator.onLine) return;
  setSync('busy', 'Menyemak…');
  try {
    const j = await authed('pull', { knownRev: D.sync.rev });
    if (j.sheetUrl) D.sync.sheetUrl = j.sheetUrl;
    if (j.unchanged || j.empty) {
      setSync('ok');
      if (D.sync.dirty || j.empty) syncNow();
      return;
    }
    if (D.sync.dirty) { setSync('warn', 'Konflik data'); return resolveConflict(j); }
    applyRemote(j);
    await V.save(D);
    setSync('ok');
    render();
    if (!silent) toast('Data dikemas kini dari Google Sheet');
  } catch (e) { setSync('err', e.message); }
}

function applyRemote(j) {
  const sync = D.sync;
  D = M.ensureUpgrades(M.fromSheet(j.data, D));
  D.sync = { ...sync, rev: j.rev, dirty: false, lastSync: Date.now() };
}

function resolveConflict(remote) {
  sheet('Data berbeza dengan Google Sheet', `
    <p class="small">Data dalam peranti ini dan dalam Google Sheet telah berubah secara berasingan. Pilih versi yang mahu disimpan:</p>
    <div class="stack">
      <button class="btn block primary" id="kLocal">Guna data peranti ini (tulis ganti Sheet)</button>
      <button class="btn block" id="kRemote">Guna data Google Sheet (ganti peranti ini)</button>
    </div>`, s => {
    $('#kLocal', s).onclick = () => { closeSheet(); syncNow(true); };
    $('#kRemote', s).onclick = async () => {
      closeSheet();
      try {
        const j = remote || await authed('pull', {});
        applyRemote(j); await V.save(D); render(); setSync('ok'); toast('Data Google Sheet digunakan');
      } catch (e) { toast(e.message, 'bad'); }
    };
  });
}

function syncChip() {
  if (!D?.sync.url) return `<span class="sync-chip" id="syncChip" title="Data disulitkan dalam peranti sahaja"><i></i>Peranti</span>`;
  let cls = ui.sync, txt = ui.syncMsg;
  if (ui.sync === 'idle' || ui.sync === 'ok') {
    cls = D.sync.dirty ? 'warn' : 'ok';
    txt = D.sync.dirty ? 'Belum segerak' : (D.sync.lastSync ? ago(D.sync.lastSync) : 'Sheet');
  }
  return `<button class="sync-chip ${cls}" id="syncChip" data-act="syncNow" title="${esc(ui.syncMsg)}"><i></i>${esc(txt || 'Ralat')}</button>`;
}
function ago(t) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'baru tadi';
  if (s < 3600) return Math.floor(s / 60) + 'm lalu';
  if (s < 86400) return Math.floor(s / 3600) + 'j lalu';
  return Math.floor(s / 86400) + 'h lalu';
}

// ======================================================================= carta SVG futuristik
function donut(segs, size = 126, th = 16, center = '') {
  const r = (size - th) / 2, C = 2 * Math.PI * r;
  const tot = segs.reduce((s, x) => s + Math.max(0, x.value), 0);
  let off = 0;
  const arcs = tot ? segs.map(x => {
    const len = (Math.max(0, x.value) / tot) * C;
    const a = `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${x.color}" stroke-width="${th}" stroke-linecap="round" stroke-dasharray="${Math.max(0, len - 4)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
    off += len; return a;
  }).join('') : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="var(--surface-2)" stroke-width="${th}"/>${arcs}${center}</svg>`;
}
function ring(score, size = 112) {
  const th = 11, r = (size - th) / 2, C = 2 * Math.PI * r;
  const v = score ?? 0;
  const col = score === null ? 'var(--line)' : v >= 80 ? 'var(--ok)' : v >= 60 ? 'var(--primary-2)' : v >= 40 ? 'var(--warn)' : 'var(--danger)';
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="var(--surface-2)" stroke-width="${th}"/>
    <circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${col}" stroke-width="${th}" stroke-linecap="round" stroke-dasharray="${(v / 100) * C} ${C}" transform="rotate(-90 ${size / 2} ${size / 2})" style="filter:drop-shadow(0 0 6px ${col})"/>
    <text x="50%" y="48%" text-anchor="middle" dominant-baseline="middle" font-size="28" font-weight="700" fill="var(--ink)" font-family="var(--font-display)">${score === null ? '–' : v}</text>
    <text x="50%" y="71%" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="var(--font)">/ 100</text></svg>`;
}
function trendChart(months) {
  const W = 340, H = 152, pad = 22, bw = 13;
  const max = Math.max(1, ...months.flatMap(m => [m.income, m.out]));
  const step = (W - pad * 2) / months.length;
  const y = v => H - 24 - (v / max) * (H - 42);
  let g = '';
  months.forEach((m, i) => {
    const x = pad + i * step + step / 2;
    g += `<rect x="${x - bw - 1.5}" y="${y(m.income)}" width="${bw}" height="${Math.max(2, H - 24 - y(m.income))}" rx="5" fill="var(--income)"/>`;
    g += `<rect x="${x + 1.5}" y="${y(m.out)}" width="${bw}" height="${Math.max(2, H - 24 - y(m.out))}" rx="5" fill="var(--wants)"/>`;
    g += `<text x="${x}" y="${H - 6}" text-anchor="middle">${M.monthLabel(m.ym).split(' ')[0]}</text>`;
  });
  return `<svg class="chart-bars" viewBox="0 0 ${W} ${H}"><line x1="${pad}" x2="${W - pad}" y1="${H - 24}" y2="${H - 24}" stroke="var(--line)"/>${g}</svg>`;
}
function compoundChart(series) {
  const W = 340, H = 140, pad = 16;
  const max = Math.max(1, series[series.length - 1].total);
  const n = Math.max(1, series.length - 1);
  const px = i => pad + (i / n) * (W - pad * 2);
  const py = v => H - 22 - (v / max) * (H - 36);
  const totPts = series.map((s, i) => `${px(i)},${py(s.total)}`).join(' ');
  const conPts = series.map((s, i) => `${px(i)},${py(s.contrib)}`).join(' ');
  return `<svg class="chart-bars" viewBox="0 0 ${W} ${H}">
    <polygon points="${px(0)},${H - 22} ${totPts} ${px(n)},${H - 22}" fill="color-mix(in srgb, var(--primary) 18%, transparent)"/>
    <polygon points="${px(0)},${H - 22} ${conPts} ${px(n)},${H - 22}" fill="color-mix(in srgb, var(--accent) 20%, transparent)"/>
    <polyline points="${totPts}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round"/>
    <polyline points="${conPts}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="4 3"/>
    <line x1="${pad}" x2="${W - pad}" y1="${H - 22}" y2="${H - 22}" stroke="var(--line)"/>
    <text x="${pad}" y="${H - 6}">Thn 0</text>
    <text x="${W / 2}" y="${H - 6}" text-anchor="middle">Thn ${Math.round(n / 2)}</text>
    <text x="${W - pad}" y="${H - 6}" text-anchor="end">Thn ${n}</text>
  </svg>`;
}
function spark(points, W = 300, H = 56) {
  if (points.length < 2) return '';
  const max = Math.max(...points), n = points.length - 1;
  const pts = points.map((p, i) => `${(i / n) * W},${H - 4 - (p / max) * (H - 8)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:${H}px;display:block"><polyline points="0,${H} ${pts} ${W},${H}" fill="color-mix(in srgb, var(--primary-2) 15%, transparent)" stroke="none"/><polyline points="${pts}" fill="none" stroke="var(--primary-2)" stroke-width="2"/></svg>`;
}
const barCls = p => (p >= 1 ? 'bad' : p >= (D.settings.alertPct || 80) / 100 ? 'warn' : '');
const progress = (p, marker) => `<div class="bar ${barCls(p)}"><span style="width:${Math.min(100, Math.max(0, p * 100))}%"></span>${marker !== undefined ? `<i class="marker" style="left:${Math.min(100, marker * 100)}%"></i>` : ''}</div>`;
const goodProgress = p => `<div class="bar"><span style="width:${Math.min(100, Math.max(0, p * 100))}%"></span></div>`;

// ======================================================================= shell & navigasi
const NAV_MOBILE = [
  ['home', 'Utama', 'home'],
  ['tx', 'Rekod', 'list'],
  ['planner', 'Rancang', 'plan'],
  ['wealth', 'Kekayaan', 'gem'],
  ['studio', 'Studio', 'spark'],
];
const NAV_SIDE = [
  ['home', 'Kokpit Utama', 'home'],
  ['tx', 'Transaksi', 'list'],
  ['planner', 'Perancang & Bajet', 'plan'],
  ['wealth', 'Kekayaan & Hutang', 'gem'],
  ['studio', 'Studio Unik', 'spark'],
  ['auto', 'Automasi Bank', 'plan'],
  ['more', 'Tetapan & Lagi', 'gear'],
];
const MORE_SUB = ['more', 'accounts', 'recurring', 'categories', 'export', 'sync', 'security', 'backup'];

function shell() {
  root.innerHTML = `
  <div class="app">
    <aside class="sidebar">
      <div class="brand"><span class="logo">RM</span><span>${APP_NAME}</span><span class="tag">2.3</span></div>
      <div class="side-xp" id="sideXp"></div>
      ${NAV_SIDE.map(([v, l, i]) => `<button data-nav="${v}">${icon(i, 20)}<span>${l}</span></button>`).join('')}
      <button class="add" data-act="addTx">${icon('plus', 20)}Tambah transaksi</button>
    </aside>
    <main id="view"></main>
    <nav class="tabbar">
      <button data-nav="home">${icon('home', 21)}<span>Utama</span></button>
      <button data-nav="wealth">${icon('gem', 21)}<span>Akaun</span></button>
      <button class="center-pill" data-act="addTx" aria-label="Tambah transaksi">${icon('plus', 20)}<span>Rekod</span></button>
      <button data-nav="tx">${icon('list', 21)}<span>Belanja</span></button>
      <button data-nav="planner">${icon('plan', 21)}<span>Rancang</span></button>
    </nav>
  </div>`;
}

function updateSideXp() {
  const el = $('#sideXp');
  if (!el || !D) return;
  const g = S.gamification(D, ui.month);
  el.innerHTML = `<div class="row between tiny"><b>${g.rank.icon} Lv.${g.rank.lv} ${g.rank.name}</b><span class="muted num">${g.xp} XP</span></div>
    <div class="bar" style="margin:6px 0 4px;height:6px"><span style="width:${g.pctNext}%"></span></div>
    <div class="row between tiny muted"><span>🔥 Streak ${g.streak} hari</span><span>${g.next ? 'Seterusnya: ' + g.next.min + ' XP' : 'Tahap Maks!'}</span></div>`;
}

function render() {
  if (!D) return;
  if (!$('#view')) shell();
  const v = ui.view === 'budget' ? 'planner' : ui.view;
  $$('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === v || (b.dataset.nav === 'more' && MORE_SUB.includes(v))));
  updateSideXp();
  const fn = VIEWS[v] || VIEWS.home;
  $('#view').innerHTML = fn();
  const after = AFTER[v]; after && after();
}
function go(v) { ui.view = v === 'budget' ? 'planner' : v; render(); window.scrollTo(0, 0); }

const monthSwitch = () => `<div class="month-switch"><button data-act="mPrev" aria-label="Bulan sebelum">${icon('left', 18)}</button><span>${M.monthLabel(ui.month)}</span><button data-act="mNext" aria-label="Bulan seterusnya">${icon('right', 18)}</button></div>`;
const topTools = () => `<div class="row" style="gap:6px">
  <button class="icon-btn ${ui.privacy ? 'on' : ''}" data-act="togglePrivacy" title="${ui.privacy ? 'Tunjukkan jumlah RM' : 'Mod Privasi (kaburkan RM)'}" aria-label="Mod privasi">${icon(ui.privacy ? 'eyeOff' : 'eye', 18)}</button>
  <button class="icon-btn" data-act="cycleTheme" title="Tukar tema latar belakang" aria-label="Tukar tema">${icon('palette', 18)}</button>
  <button class="icon-btn ${MORE_SUB.includes(ui.view) ? 'on' : ''}" data-nav="more" title="Tetapan & Lagi" aria-label="Tetapan">${icon('gear', 18)}</button>
</div>`;
const head = (title, sub = '', right = '') => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="row" style="gap:8px">${right}</div></div>`;
const subHead = (title, right = '') => `<button class="back" data-nav="${ui.view === 'sync' ? 'backup' : 'more'}">${icon('left', 18)} ${ui.view === 'sync' ? 'Backup & Pulih' : 'Tetapan & Lagi'}</button>${head(title, '', right)}`;

function greet() {
  const h = new Date().getHours();
  const w = h < 12 ? 'Selamat pagi' : h < 15 ? 'Selamat tengah hari' : h < 19 ? 'Selamat petang' : 'Selamat malam';
  return `${w}${D.settings.name ? ', ' + esc(D.settings.name) : ''}`;
}

function txRow(t, idx) {
  const { cat, acc } = idx;
  const c = cat[t.categoryId];
  let icn = c?.icon || '•', title = c?.name || 'Tanpa kategori', sign = '-', cls = '';
  if (t.type === 'income') { sign = '+'; cls = 'pos'; }
  if (t.type === 'transfer') { icn = '🔁'; title = 'Pindahan'; sign = ''; }
  if (t.type === 'saving') { cls = ''; }
  if (t.type === 'adjust') { icn = '⚖️'; title = 'Pelarasan baki'; sign = t.amount >= 0 ? '+' : '-'; }
  const accTxt = t.type === 'transfer' || (t.type === 'saving' && t.toAccountId)
    ? `${esc(acc[t.accountId]?.name || '?')} → ${esc(acc[t.toAccountId]?.name || '?')}`
    : esc(acc[t.accountId]?.name || '');
  const goal = t.goalId ? D.goals.find(g => g.id === t.goalId) : null;
  const debt = t.debtId ? D.debts.find(d => d.id === t.debtId) : null;
  const extra = goal ? ` · 🎯 ${esc(goal.name)}` : debt ? ` · 💳 ${esc(debt.name)}` : '';
  return `<button class="item" data-act="editTx" data-id="${t.id}">
    <div class="ico">${icn}</div>
    <div class="grow"><div class="t1 ellipsis">${esc(t.note || title)}</div><div class="t2 ellipsis">${t.note ? esc(title) + ' · ' : ''}${accTxt}${extra}${t.hasReceipt ? ' · 🧾' : ''}${t.recurringId ? ' · 🔄' : ''}</div></div>
    <div class="amt num ${cls}">${sign}${M.rm(Math.abs(t.amount))}</div></button>`;
}

// ======================================================================= PAPARAN UTAMA (KOKPIT)
const VIEWS = {};
const AFTER = {};

VIEWS.home = () => {
  const ym = ui.month;
  const H = M.health(D, ym);
  const st = H.st;
  const idx = M.indexes(D);
  const bal = M.accountBalances(D);
  const totalAccounts = D.accounts.filter(a => !a.archived).reduce((s, a) => s + (bal[a.id] || 0), 0);
  const sts = S.safeToSpend(D, ym);
  const gm = S.gamification(D, ym);
  const road = S.financialRoadmap(D, ym);
  const alerts = D.categories.filter(c => c.budget > 0 && !c.archived).map(c => ({ c, spent: st.byCat[c.id] || 0, p: (st.byCat[c.id] || 0) / c.budget }))
    .filter(x => x.p >= (D.settings.alertPct || 80) / 100);
  const recent = [...D.transactions].sort((a, b) => (b.date + b.createdAt) > (a.date + a.createdAt) ? 1 : -1).slice(0, 3);
  const coolingCount = (D.impulseVault || []).filter(x => x.status === 'cooling').length;
  const inboxCount = (D.inbox || []).length;
  const bills = A.upcomingBills(D, 7);
  const nextBill = bills.list[0] || null;
  const displayName = D.settings.name || 'Pengguna';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'W';
  const hasNotifDot = inboxCount > 0 || alerts.length > 0;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  const showInstall = (deferredInstall || isIOS) && !matchMedia('(display-mode: standalone)').matches && !localStorage.getItem('wk_hideInstall');

  return `
  <section class="home-hero">
    <div class="hero-top">
      <button class="avatar-wrap" data-nav="more" aria-label="Tetapan dan profil">
        <span class="avatar-circle">${esc(initial)}<span class="avatar-gear">⚙</span></span>
        <span>
          <div class="hero-hello">Hello,</div>
          <div class="hero-name ellipsis">${esc(displayName)}</div>
        </span>
      </button>
      <div class="hero-actions">
        <button class="hero-ico-btn" data-nav="auto" title="Notifikasi & Peti Masuk Auto" aria-label="Notifikasi">
          ${icon('bell', 18)}${hasNotifDot ? '<i class="hero-dot"></i>' : ''}
        </button>
        <button class="hero-ico-btn" data-act="cycleTheme" title="Tukar tema latar belakang" aria-label="Tema">${icon('palette', 18)}</button>
        <button class="hero-ico-btn" data-act="lockNow" title="${lockable ? 'Kunci app' : 'Tetapkan PIN'}" aria-label="Kunci">${icon('lock', 18)}</button>
      </div>
    </div>

    <div class="hero-center">
      <div class="hero-acct-lbl">Jumlah Baki Akaun</div>
      <div class="hero-bal-row">
        <div class="hero-bal num">${ui.privacy ? 'RM •••••' : M.rm(totalAccounts)}</div>
        <button class="hero-eye" data-act="togglePrivacy" title="${ui.privacy ? 'Tunjukkan baki' : 'Sembunyikan baki'}" aria-label="Sembunyi atau tunjuk baki">
          ${icon(ui.privacy ? 'eyeOff' : 'eye', 18)}
        </button>
      </div>
      <div class="hero-subline">
        ${sts.inc > 0 && sts.isCur
          ? `🧭 Baki selamat hari ini: <b class="num">${ui.privacy ? 'RM •••' : M.rm(Math.max(0, sts.perDay))}</b>`
          : `Aliran ${M.monthLabel(ym)}: <b class="num">${ui.privacy ? 'RM •••' : M.rm(st.net)}</b>`}
      </div>
      <button class="hero-link" data-nav="accounts">Lihat Semua Akaun →</button>
    </div>
  </section>

  ${inboxCount ? `<div class="inbox-banner" style="margin-top:0">
    <div style="font-size:21px">📥</div>
    <div class="grow small"><b>${inboxCount} transaksi auto dari bank</b><div class="tiny muted">Ketik untuk semak & sahkan dalam 1 saat</div></div>
    <button class="btn sm primary" data-nav="auto">Semak</button>
  </div>` : ''}

  ${showInstall ? `<div class="install-banner" style="margin-top:0;margin-bottom:14px"><div style="font-size:22px">📲</div><div class="grow small"><b>Pasang ${APP_NAME} di telefon</b><br>${deferredInstall ? 'Buka skrin penuh & luar talian.' : 'Kongsi ⎋ → Add to Home Screen.'}</div>${deferredInstall ? '<button class="btn sm primary" data-act="install">Pasang</button>' : ''}<button class="x" data-act="hideInstall" aria-label="Tutup">×</button></div>` : ''}

  <div class="sec-head" style="margin-top:6px">
    <h2>Tindakan Pantas</h2>
    <button class="link" data-act="openAnalytics">Analitik →</button>
  </div>
  <div class="qa-grid">
    <button class="qa-item" id="homeVoiceTile">
      <span class="qa-ico">🎙️</span>
      <span class="qa-lbl">Input Suara</span>
    </button>
    <button class="qa-item" data-nav="auto">
      <span class="qa-ico">📥${inboxCount ? `<span class="qa-pill">${inboxCount} BARU</span>` : ''}</span>
      <span class="qa-lbl">Auto Bank</span>
    </button>
    <button class="qa-item" data-act="openBudget">
      <span class="qa-ico">📊<span class="qa-pill teal">50/30/20</span></span>
      <span class="qa-lbl">Bajet</span>
    </button>
    <button class="qa-item" data-nav="wealth">
      <span class="qa-ico">🎯</span>
      <span class="qa-lbl">Tabung</span>
    </button>
    <button class="qa-item" data-act="openImpulse">
      <span class="qa-ico">🧊${coolingCount ? `<span class="qa-pill violet">${coolingCount} AKTIF</span>` : ''}</span>
      <span class="qa-lbl">Anti-Impuls</span>
    </button>
    <button class="qa-item" data-act="openWorkCost">
      <span class="qa-ico">⏳</span>
      <span class="qa-lbl">Masa Kerja</span>
    </button>
    <button class="qa-item" data-act="openSplit">
      <span class="qa-ico">🍽️</span>
      <span class="qa-lbl">Bahagi Bil</span>
    </button>
    <button class="qa-item" data-nav="studio">
      <span class="qa-ico">✨<span class="qa-pill violet">LV.${gm.rank.lv}</span></span>
      <span class="qa-lbl">Wrapped</span>
    </button>
  </div>

  <div class="sec-head">
    <h2>Khas Untuk Anda</h2>
    <button class="link" data-nav="planner">Semua →</button>
  </div>
  <div class="feat-grid">
    <button class="feat-tile" data-act="openRoadmap">
      <span class="qa-pill teal">${road.completedCount}/6 SIAP</span>
      <span class="qa-ico">🧭</span>
      <span class="qa-lbl">Peta Kewangan</span>
    </button>
    <button class="feat-tile" data-act="openCalc">
      <span class="qa-pill">KIRA</span>
      <span class="qa-ico">📈</span>
      <span class="qa-lbl">Kompaun ASB</span>
    </button>
    <button class="feat-tile" data-nav="wealth">
      <span class="qa-pill violet">JIMAT</span>
      <span class="qa-ico">⚔️</span>
      <span class="qa-lbl">Bebas Hutang</span>
    </button>
    <button class="feat-tile" data-act="openCalc">
      <span class="qa-pill teal">2.5%</span>
      <span class="qa-ico">🤲</span>
      <span class="qa-lbl">Zakat & LHDN</span>
    </button>
  </div>

  ${nextBill ? `<button class="mini-strip" style="width:100%;text-align:left" data-nav="recurring">
    <span style="font-size:20px">${nextBill.icon}</span>
    <span class="grow small"><b>Bil terdekat: ${esc(nextBill.name)}</b><div class="tiny muted">${nextBill.inDays === 0 ? 'Hari ini' : `Dalam ${nextBill.inDays} hari`} · ${esc(nextBill.account)}</div></span>
    <span class="num secret" style="font-weight:700;color:var(--warn)">${M.rm(nextBill.amount, 0)}</span>
  </button>` : ''}

  <div class="sec-head">
    <h2>Transaksi Terkini</h2>
    <button class="link" data-nav="tx">Lihat Semua →</button>
  </div>
  <section class="card" style="margin-top:0;padding:6px 18px">
    ${recent.length
      ? `<div class="list">${recent.map(t => txRow(t, idx)).join('')}</div>`
      : `<div class="empty" style="padding:20px 8px">
          <div class="small muted">Belum ada transaksi lagi. Mula dalam 30 saat!</div>
          <div class="row wrap" style="justify-content:center;margin-top:12px">
            <button class="btn sm primary" data-act="openWizard">🪄 Wizard 30s</button>
            <button class="btn sm accent" data-act="loadDemo">✨ Data Demo</button>
          </div>
        </div>`}
  </section>`;
};
AFTER.home = () => {
  const vt = $('#homeVoiceTile');
  if (vt) vt.onclick = () => startVoice(txt => {
    const p = M.parseQuick(D, txt);
    txForm({}, {
      type: p.type,
      amount: p.amount || '',
      categoryId: p.categoryId || '',
      accountId: p.accountId || D.accounts.find(a => !a.archived)?.id || '',
      toAccountId: p.toAccountId || '',
      note: p.note || txt,
    });
  }, vt);
};

// ======================================================================= TRANSAKSI
VIEWS.tx = () => {
  const idx = M.indexes(D);
  const f = ui.f;
  const q = f.q.toLowerCase();
  let list = D.transactions.filter(t => M.monthOf(t.date) === ui.month);
  if (f.type) list = list.filter(t => t.type === f.type);
  if (f.acc) list = list.filter(t => t.accountId === f.acc || t.toAccountId === f.acc);
  if (f.cat) list = list.filter(t => t.categoryId === f.cat);
  if (q) list = list.filter(t => [t.note, idx.cat[t.categoryId]?.name, idx.acc[t.accountId]?.name, String(t.amount)].join(' ').toLowerCase().includes(q));
  list.sort((a, b) => (b.date + (b.createdAt || 0)) > (a.date + (a.createdAt || 0)) ? 1 : -1);
  const groups = {};
  list.forEach(t => (groups[t.date] ||= []).push(t));
  const inSum = list.filter(t => t.type === 'income').reduce((s, t) => s + +t.amount, 0);
  const outSum = list.filter(t => t.type === 'expense' || t.type === 'saving').reduce((s, t) => s + +t.amount, 0);
  const types = [['', 'Semua'], ['expense', 'Belanja'], ['income', 'Pendapatan'], ['saving', 'Simpanan'], ['transfer', 'Pindahan']];
  return `
  ${head('Transaksi', 'Rekod aliran masuk & keluar', monthSwitch() + topTools())}
  <input class="input" id="txSearch" placeholder="🔍  Cari catatan, kategori, akaun…" value="${esc(f.q)}" style="margin-bottom:10px">
  <div class="chips" style="margin-bottom:10px">${types.map(([v, l]) => `<button class="chip ${f.type === v ? 'on' : ''}" data-act="fType" data-v="${v}">${l}</button>`).join('')}</div>
  <div class="two" style="margin-bottom:6px">
    <select class="input" id="fAcc">${opt(D.accounts.map(a => [a.id, a.name]), f.acc, 'Semua akaun')}</select>
    <select class="input" id="fCat">${opt(D.categories.filter(c => !c.system).map(c => [c.id, c.icon + ' ' + c.name]), f.cat, 'Semua kategori')}</select>
  </div>
  <div class="row between small" style="padding:8px 4px"><span class="muted">${list.length} transaksi</span><span class="num secret"><span class="pos">+${M.rm(inSum, 0)}</span> · <span class="neg">-${M.rm(outSum, 0)}</span></span></div>
  ${list.length ? Object.entries(groups).map(([d, ts]) => {
    const net = ts.reduce((s, t) => s + (t.type === 'income' ? +t.amount : t.type === 'expense' || t.type === 'saving' ? -t.amount : 0), 0);
    return `<div class="day-head"><span>${M.fmtDateLong(d)}</span><span class="num secret">${net ? M.rm(net) : ''}</span></div><div class="card" style="margin-top:0;padding:4px 18px"><div class="list">${ts.map(t => txRow(t, idx)).join('')}</div></div>`;
  }).join('') : `<div class="card empty"><div class="big">🔍</div>Tiada transaksi untuk ${M.monthLabel(ui.month)}${f.q || f.type || f.acc || f.cat ? ' dengan penapis ini' : ''}.</div>`}`;
};
AFTER.tx = () => {
  const s = $('#txSearch');
  s.oninput = () => { ui.f.q = s.value; const pos = s.selectionStart; render(); const n = $('#txSearch'); n.focus(); n.setSelectionRange(pos, pos); };
  $('#fAcc').onchange = e => { ui.f.acc = e.target.value; render(); };
  $('#fCat').onchange = e => { ui.f.cat = e.target.value; render(); };
};

// ======================================================================= PERANCANG KEWANGAN (BAJET + PETA + KALKULATOR)
VIEWS.planner = () => {
  const tab = ui.planTab || 'analitik';
  const subtabs = `<div class="subtabs">
    <button class="${tab === 'analitik' ? 'on' : ''}" data-act="planTab" data-v="analitik">📈 Analitik & Skor</button>
    <button class="${tab === 'bajet' ? 'on' : ''}" data-act="planTab" data-v="bajet">📊 Bajet 50/30/20</button>
    <button class="${tab === 'peta' ? 'on' : ''}" data-act="planTab" data-v="peta">🧭 Peta & Panduan</button>
    <button class="${tab === 'kalkulator' ? 'on' : ''}" data-act="planTab" data-v="kalkulator">🧮 Kalkulator</button>
  </div>`;

  let content = '';
  if (tab === 'analitik') {
    const ym = ui.month;
    const H = M.health(D, ym);
    const st = H.st;
    const m = H.m;
    const inc = st.income;
    const insights = S.copilotInsights(D, ym);
    const bills = A.upcomingBills(D, 14);
    const months = Array.from({ length: 6 }, (_, i) => M.addMonths(ym, i - 5)).map(mo => { const s = M.monthStats(D, mo); return { ym: mo, income: s.income, out: s.expense + s.saving }; });
    const split = [{ k: 'needs', v: st.needs }, { k: 'wants', v: st.wants }, { k: 'savings', v: st.savingsGroup }];
    const kpiBadge = (ok, warn) => ok ? '<span class="badge ok">Sihat</span>' : warn ? '<span class="badge warn">Sederhana</span>' : '<span class="badge bad">Perhatian</span>';
    content = `
    <div class="copilot" style="margin-top:0;margin-bottom:14px">
      <div class="orb">${insights[0].icon}</div>
      <div class="grow"><div class="c-title">Co-Pilot WangKu · ${esc(insights[0].tag)}</div><div class="c-text">${esc(insights[0].text)}</div></div>
    </div>
    <div class="kpis kpis-4" style="margin-top:0">
      <div class="kpi"><div class="k">Aliran Bersih</div><div class="v num secret ${st.net < 0 ? 'neg' : 'pos'}">${M.rm(st.net, 0)}</div><div class="t muted">Masuk − Keluar</div></div>
      <div class="kpi"><div class="k">Kadar Simpanan</div><div class="v num secret">${M.pct(m.savingsRate)}</div><div class="t">${inc ? kpiBadge(m.savingsRate >= .2, m.savingsRate >= .1) : '<span class="badge mute">—</span>'} <span class="muted">≥ 20%</span></div></div>
      <div class="kpi"><div class="k">DSR (AKPK)</div><div class="v num secret">${M.pct(m.dsr)}</div><div class="t">${inc ? kpiBadge(m.dsr <= .35, m.dsr <= .42) : '<span class="badge mute">—</span>'} <span class="muted">≤ 35%</span></div></div>
      <div class="kpi"><div class="k">Dana Kecemasan</div><div class="v num secret">${isFinite(m.emergency) ? m.emergency.toFixed(1) + ' bln' : '—'}</div><div class="t">${isFinite(m.emergency) ? kpiBadge(m.emergency >= 6, m.emergency >= 3) : '<span class="badge mute">—</span>'} <span class="muted">3–6 bln</span></div></div>
    </div>
    <div class="grid-2" style="margin-top:16px">
      <section class="card">
        <h2>Skor Kesihatan Kewangan <span class="badge ${H.total === null ? 'mute' : H.total >= 60 ? 'ok' : H.total >= 40 ? 'warn' : 'bad'}">${H.grade}</span></h2>
        <div class="row" style="gap:16px;align-items:flex-start">
          ${ring(H.total)}
          <div class="grow">${H.parts.map(p => `<div style="margin-bottom:8px"><div class="row between tiny"><span>${p.label} <span class="muted">${p.target}</span></span><b class="num">${p.score}/${p.max}</b></div><div class="bar ${p.score >= p.max * .7 ? '' : p.score > 0 ? 'warn' : 'bad'}"><span style="width:${(p.score / p.max) * 100}%"></span></div></div>`).join('')}</div>
        </div>
      </section>
      <section class="card">
        <h2>Kaedah 50/30/20 <button class="link" data-act="planTab" data-v="bajet">Urus Bajet →</button></h2>
        <div class="donut-wrap">
          ${donut(split.map(x => ({ value: x.v, color: M.GROUPS[x.k].color })), 120, 16, `<text x="50%" y="46%" text-anchor="middle" font-size="10.5" fill="var(--muted)" font-family="var(--font)">Diguna</text><text x="50%" y="61%" text-anchor="middle" font-size="16" font-weight="700" fill="var(--ink)" font-family="var(--font-display)">${inc ? Math.round(((st.needs + st.wants + st.savingsGroup) / inc) * 100) + '%' : '—'}</text>`)}
          <div class="legend">${split.map(x => {
            const p = inc ? x.v / inc : 0, t = M.GROUPS[x.k].target;
            const bad = x.k === 'savings' ? p < t : p > t;
            return `<div class="lg"><span class="dot" style="background:${M.GROUPS[x.k].color}"></span><span class="small">${M.GROUPS[x.k].label}<br><span class="muted tiny num secret">${M.rm(x.v, 0)}</span></span><span class="small num" style="text-align:right"><b class="${inc && bad ? 'neg' : ''}">${inc ? Math.round(p * 100) : 0}%</b><br><span class="muted tiny">sasaran ${t * 100}%</span></span></div>`;
          }).join('')}</div>
        </div>
      </section>
    </div>
    <div class="grid-2" style="margin-top:16px">
      <section class="card"><h2>Trend 6 Bulan <span class="tiny muted"><span style="color:var(--income)">■</span> Masuk <span style="color:var(--wants)">■</span> Keluar</span></h2>${trendChart(months)}</section>
      <section class="card"><h2>📅 Radar Bil (14 Hari) <button class="link" data-nav="recurring">Urus →</button></h2>
        ${bills.list.length ? bills.list.slice(0, 4).map(b => `<div class="bill-row">
          <div class="ico" style="width:36px;height:36px;font-size:16px">${b.icon}</div>
          <div class="grow"><div class="small" style="font-weight:700">${esc(b.name)}</div><div class="tiny muted">${esc(b.account)} · ${M.fmtDateLong(b.dueISO)}</div></div>
          <div style="text-align:right"><div class="num secret" style="font-weight:700;font-size:14px">${M.rm(b.amount, 0)}</div><span class="due-pill ${b.inDays <= 3 ? 'soon' : ''}">${b.inDays === 0 ? 'Hari ini' : b.inDays + ' hari'}</span></div>
        </div>`).join('') : '<div class="empty small">Tiada bil berulang dalam 14 hari akan datang.</div>'}
      </section>
    </div>`;
  } else if (tab === 'bajet') {
    const st = M.monthStats(D, ui.month);
    const inc = st.income || D.settings.monthlyIncome || 0;
    const groups = ['needs', 'wants', 'savings'];
    const totalBudget = D.categories.filter(c => c.type !== 'income' && !c.system && !c.archived).reduce((s, c) => s + (+c.budget || 0), 0);
    const totalSpent = st.expense + st.saving;
    content = `
    <section class="card" style="margin-top:0">
      <div class="row between wrap">
        <div><div class="muted small">Dibelanja / Jumlah Bajet</div><div style="font-size:25px;font-weight:700" class="num secret">${M.rm(totalSpent, 0)} <span class="muted" style="font-size:15px">/ ${M.rm(totalBudget, 0)}</span></div></div>
        <button class="btn sm primary" data-act="incomeSet">Gaji Bersih: ${inc ? M.rm(inc, 0) : 'Tetapkan'}</button>
      </div>
      <div style="margin-top:12px">${progress(totalBudget ? totalSpent / totalBudget : 0)}</div>
      ${inc ? `<div class="two" style="grid-template-columns:repeat(3,1fr);margin-top:14px">${groups.map(g => {
        const used = g === 'needs' ? st.needs : g === 'wants' ? st.wants : st.savingsGroup;
        const tgt = inc * M.GROUPS[g].target;
        return `<div class="kpi" style="box-shadow:none;background:var(--surface-2);padding:11px"><div class="k" style="color:${M.GROUPS[g].color}">${M.GROUPS[g].label} ${M.GROUPS[g].target * 100}%</div><div class="num secret" style="font-weight:700;font-size:16px;margin-top:2px">${M.rm(used, 0)}</div><div class="tiny muted num secret">sasaran ${M.rm(tgt, 0)}</div></div>`;
      }).join('')}</div>` : '<p class="small muted" style="margin-bottom:0">Tetapkan anggaran pendapatan bersih bulanan untuk aktifkan cadangan 50/30/20 automatik.</p>'}
    </section>
    ${groups.map(g => {
      const cats = D.categories.filter(c => c.group === g && c.type !== 'income' && !c.archived && !c.system);
      const gb = cats.reduce((s, c) => s + (+c.budget || 0), 0);
      const gs = cats.reduce((s, c) => s + (st.byCat[c.id] || 0), 0);
      return `<section class="card"><h2><span><span class="dot" style="display:inline-block;width:10px;height:10px;border-radius:4px;background:${M.GROUPS[g].color};margin-right:7px"></span>${M.GROUPS[g].label}</span><span class="small muted num secret">${M.rm(gs, 0)} / ${M.rm(gb, 0)}</span></h2>
        ${cats.map(c => {
          const sp = st.byCat[c.id] || 0, p = c.budget ? sp / c.budget : 0;
          return `<button class="item" style="padding:10px 0;display:block" data-act="editBudget" data-id="${c.id}">
            <div class="row between small" style="margin-bottom:6px"><span>${c.icon} ${esc(c.name)}</span><span class="num secret">${c.budget ? `<b>${M.rm(sp, 0)}</b> / ${M.rm(c.budget, 0)}` : `<b>${M.rm(sp, 0)}</b> <span class="muted">· ketik untuk bajet</span>`}</span></div>
            ${c.budget ? progress(p) : ''}
            ${c.budget && p >= 1 ? `<div class="tiny neg" style="margin-top:4px">Melebihi bajet ${M.rm(sp - c.budget, 0)}</div>` : c.budget && p >= (D.settings.alertPct / 100) ? `<div class="tiny" style="color:var(--warn);margin-top:4px">${Math.round(p * 100)}% digunakan · baki ${M.rm(c.budget - sp, 0)}</div>` : ''}
          </button>`;
        }).join('')}
      </section>`;
    }).join('')}`;
  } else if (tab === 'peta') {
    const road = S.financialRoadmap(D, ui.month);
    const H = M.health(D, ui.month);
    const dsrPct = isFinite(H.m.dsr) ? Math.min(100, H.m.dsr * 100) : 0;
    const avgE = H.m.avgExp || 2500;
    const isFam = D.settings.familyStatus === 'keluarga';
    const targetEm = avgE * (isFam ? 6 : 3);
    const targetEmMax = avgE * (isFam ? 9 : 6);
    content = `
    <section class="card glow-card" style="margin-top:0">
      <div class="row between wrap" style="margin-bottom:12px">
        <div>
          <h2 style="margin:0">🧭 Peta 6 Peringkat Kewangan Peribadi</h2>
          <div class="tiny muted">Disusun mengikut garis panduan perancangan kewangan Malaysia (AKPK & BNM)</div>
        </div>
        <div class="seg" style="margin:0;min-width:210px">
          <button class="${!isFam ? 'on' : ''}" data-act="setFam" data-v="bujang">Bujang (3–6 bln)</button>
          <button class="${isFam ? 'on' : ''}" data-act="setFam" data-v="keluarga">Keluarga (6–9 bln)</button>
        </div>
      </div>
      <div class="row between small" style="margin-bottom:8px"><span>Kemajuan keseluruhan</span><b class="num">${road.completedCount} / 6 Peringkat Dicapai</b></div>
      ${goodProgress(road.completedCount / 6)}
      <div class="roadmap" style="margin-top:14px">
        ${road.stages.map((st, idx) => `
          <div class="stage ${st.done ? 'done' : idx === road.currentIdx ? 'active' : ''}">
            <div class="stage-num">${st.done ? '✓' : st.n}</div>
            <div class="grow">
              <div class="row between wrap" style="gap:6px">
                <b>Tahap ${st.n}: ${esc(st.title)}</b>
                ${st.done ? '<span class="badge ok">Tercapai</span>' : idx === road.currentIdx ? '<span class="badge info">Fokus Sekarang</span>' : '<span class="badge mute">Seterusnya</span>'}
              </div>
              <div class="tiny muted" style="margin-top:2px">${esc(st.sub)}</div>
              <div class="small" style="margin-top:6px;color:var(--ink-2)">${esc(st.tip)}</div>
            </div>
          </div>`).join('')}
      </div>
    </section>

    <div class="grid-2" style="margin-top:16px">
      <section class="card">
        <h2>🩺 Meter DSR Anda (Garis Panduan AKPK)</h2>
        <div class="row between small" style="margin-bottom:8px">
          <span>Nisbah Khidmat Hutang Semasa</span>
          <b class="num" style="font-size:18px;color:${!isFinite(H.m.dsr) ? 'var(--muted)' : H.m.dsr <= .35 ? 'var(--ok)' : H.m.dsr <= .42 ? 'var(--warn)' : 'var(--danger)'}">${M.pct(H.m.dsr)}</b>
        </div>
        <div class="bar" style="height:12px;background:linear-gradient(90deg,rgba(52,211,153,.3) 0% 35%,rgba(251,191,36,.3) 35% 43%,rgba(251,113,133,.35) 43% 100%)">
          <i class="marker" style="left:${dsrPct}%;width:4px;background:var(--ink);opacity:1;border-radius:3px"></i>
        </div>
        <div class="row between tiny muted" style="margin-top:6px"><span>🟢 Sihat (&lt;35%)</span><span>🟡 Waspada (35–42%)</span><span>🔴 Bahaya (≥43%)</span></div>
        <p class="small muted" style="margin-top:10px;margin-bottom:0">DSR = Jumlah ansuran hutang ÷ Gaji bersih. Bank & AKPK mengesyorkan DSR di bawah 35% agar anda ada ruang bernafas jika kadar OPR atau kos hidup meningkat.</p>
      </section>

      <section class="card">
        <h2>🆘 Sasaran Tabung Kecemasan Pintar</h2>
        <div class="row between small"><span>Status: <b>${isFam ? 'Berkeluarga / Ada Tanggungan' : 'Bujang'}</b></span><span class="badge info">${isFam ? '6–9 bulan' : '3–6 bulan'}</span></div>
        <div class="two" style="margin-top:12px">
          <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Sasaran Minimum</div><div class="v num secret" style="font-size:19px">${M.rm(targetEm, 0)}</div><div class="tiny muted">${isFam ? '6' : '3'} × purata belanja</div></div>
          <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Sasaran Ideal</div><div class="v num secret" style="font-size:19px">${M.rm(targetEmMax, 0)}</div><div class="tiny muted">${isFam ? '9' : '6'} × purata belanja</div></div>
        </div>
        <p class="tiny muted" style="margin-top:10px;margin-bottom:0">Dana cair semasa anda: <b class="num secret">${M.rm(H.m.liquid, 0)}</b>. Simpan di instrumen mudah cair seperti ASB, Tabung Haji atau akaun simpanan berfaedah tinggi.</p>
      </section>
    </div>

    <section class="card">
      <h2>📚 Panduan Kewangan Peribadi (Gaya Mudah)</h2>
      <details class="guide" open>
        <summary><span>1. Peraturan 50 / 30 / 20 — Cara Paling Senang Bahagi Gaji</span><span>▾</span></summary>
        <div class="g-body">
          <ul>
            <li><b>50% Keperluan:</b> Sewa/rumah, bil elektrik/air, barang dapur, pengangkutan, takaful asas.</li>
            <li><b>30% Kehendak:</b> Makan luar, kafe, langganan hiburan, shopping, hobi.</li>
            <li><b>20% Simpanan & Hutang:</b> Tabung kecemasan, ASB/TH/Emas, dan bayaran hutang tambahan.</li>
            <li><i>Tip permulaan:</i> Jika gaji masih ketat, mula dengan <b>60/25/15</b> dan naikkan simpanan sedikit demi sedikit setiap kenaikan gaji.</li>
          </ul>
        </div>
      </details>
      <details class="guide">
        <summary><span>2. Strategi Bebas Hutang: Snowball vs Avalanche</span><span>▾</span></summary>
        <div class="g-body">
          <ul>
            <li><b>Kaedah Snowball (Bola Salji):</b> Fokus habis bayar hutang berbaki <i>paling kecil</i> dahulu. Bagus untuk rasa cepat menang dan kekal bersemangat!</li>
            <li><b>Kaedah Avalanche (Runtuhan Salji):</b> Fokus hutang berkadar <i>faedah paling tinggi</i> dahulu (cth: Kad Kredit 15–18%). Paling jimat wang faedah secara matematik.</li>
            <li>Cuba bandingkan kedua-duanya dengan hutang sebenar anda di tab <b>Kekayaan</b>!</li>
          </ul>
        </div>
      </details>
      <details class="guide">
        <summary><span>3. Pelaburan & Persaraan Malaysia (ASB, TH, KWSP)</span><span>▾</span></summary>
        <div class="g-body">
          <ul>
            <li><b>KWSP (3 Akaun):</b> Akaun Persaraan (75% jangka panjang), Akaun Sejahtera (15% rumah/kesihatan), Akaun Fleksibel (10% kecemasan — elakkan keluar kecuali terdesak).</li>
            <li><b>Bekerja sendiri?</b> Guna <b>i-Saraan KWSP</b> untuk terima insentif sumbangan padanan kerajaan.</li>
            <li><b>Diversifikasi mudah:</b> Gabungkan simpanan berisiko rendah (ASB / Tabung Haji ~4–5.5%) + emas/ETF untuk lawan inflasi jangka panjang.</li>
          </ul>
        </div>
      </details>
      <details class="guide">
        <summary><span>4. Zakat & Kelebihan Rebat Cukai LHDN</span><span>▾</span></summary>
        <div class="g-body">
          <ul>
            <li>Zakat pendapatan & simpanan (2.5%) diwajibkan apabila mencapai nisab & haul.</li>
            <li><b>Kelebihan perancangan tunai:</b> Bayaran zakat layak mendapat <b>rebat cukai 100% ringgit-ke-ringgit</b> daripada cukai pendapatan LHDN anda!</li>
          </ul>
        </div>
      </details>
    </section>`;
  } else {
    // Sub-tab 3: Kalkulator Pintar
    const c = ui.calc;
    const cf = S.compoundForecast(c.init, c.monthly, c.rate, c.years);
    const fireTarget = (c.retireExp || 3000) * 12 * 25; // Peraturan 4%
    const bal = M.accountBalances(D);
    const st = M.monthStats(D, ui.month);
    const curInc = st.income || D.settings.monthlyIncome || 4500;
    const liq = M.liquidTotal(D, bal);
    const zk = S.zakatCalc(curInc, liq, c.nisab);

    content = `
    <div class="grid-2">
      <section class="card glow-card" style="margin-top:0">
        <h2>📈 Simulator Kuasa Kompaun</h2>
        <div class="chips" style="margin-bottom:12px">
          <button class="chip ${c.rate === 5.5 ? 'on' : ''}" data-act="setRate" data-v="5.5">ASB / TH (~5.5%)</button>
          <button class="chip ${c.rate === 6 ? 'on' : ''}" data-act="setRate" data-v="6">KWSP (~6%)</button>
          <button class="chip ${c.rate === 8 ? 'on' : ''}" data-act="setRate" data-v="8">ETF / Saham (~8%)</button>
        </div>
        <div class="slider-row"><div class="sl-head"><span>Modal Permulaan</span><b id="vInit">${M.rm(c.init, 0)}</b></div><input class="f-range" type="range" id="slInit" min="0" max="50000" step="500" value="${c.init}"></div>
        <div class="slider-row"><div class="sl-head"><span>Simpanan Bulanan</span><b id="vMonthly">${M.rm(c.monthly, 0)}/bln</b></div><input class="f-range" type="range" id="slMonthly" min="50" max="5000" step="50" value="${c.monthly}"></div>
        <div class="slider-row"><div class="sl-head"><span>Tempoh Pelaburan</span><b id="vYears">${c.years} tahun</b></div><input class="f-range" type="range" id="slYears" min="1" max="35" step="1" value="${c.years}"></div>
        <div class="slider-row"><div class="sl-head"><span>Kadar Pulangan Tahunan</span><b id="vRate">${c.rate}%</b></div><input class="f-range" type="range" id="slRate" min="1" max="14" step="0.5" value="${c.rate}"></div>
        <div id="cfOut">
          <div class="two" style="margin-bottom:12px">
            <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Jumlah Masa Depan</div><div class="v num pos" style="font-size:20px">${M.rm(cf.total, 0)}</div><div class="tiny muted">Modal ${M.rm(cf.contrib, 0)}</div></div>
            <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Untung Kompaun</div><div class="v num" style="font-size:20px;color:var(--primary-2)">+${M.rm(cf.profit, 0)}</div><div class="tiny muted">${Math.round((cf.profit / Math.max(1, cf.total)) * 100)}% ialah dividen!</div></div>
          </div>
          ${compoundChart(cf.series)}
          <div class="row between tiny muted" style="margin-top:4px"><span><span style="color:var(--primary)">▬</span> Jumlah Nilai</span><span><span style="color:var(--accent)">┄</span> Modal Sendiri</span></div>
        </div>
      </section>

      <div>
        <section class="card" style="margin-top:0">
          <h2>🏖️ Sasaran Dana Persaraan (FIRE)</h2>
          <p class="tiny muted" style="margin-top:0">Berdasarkan Peraturan 4%: kumpul 25× belanja tahunan supaya pulangan pelaburan dapat menampung kos sara hidup anda.</p>
          <div class="slider-row"><div class="sl-head"><span>Belanja Bulanan Impian Ketika Bersara</span><b id="vRet">${M.rm(c.retireExp, 0)}/bln</b></div><input class="f-range" type="range" id="slRet" min="1500" max="15000" step="250" value="${c.retireExp}"></div>
          <div id="retOut" class="kpi" style="box-shadow:none;background:var(--surface-2)">
            <div class="k">Sasaran Dana Kebebasan Kewangan</div>
            <div class="v num" style="font-size:26px;color:var(--primary)">${M.rm(fireTarget, 0)}</div>
            <div class="tiny muted">Bandingkan dengan penanda aras Simpanan Asas KWSP (RM240k–RM390k) + pelaburan tambahan anda.</div>
          </div>
        </section>

        <section class="card">
          <h2>🤲 Kalkulator Zakat Malaysia (2.5%)</h2>
          <p class="tiny muted" style="margin-top:0">Diisi automatik daripada pendapatan & baki cair anda. Bayaran zakat layak dapat <b>rebat cukai LHDN</b>.</p>
          <div class="slider-row"><div class="sl-head"><span>Rujukan Nisab Semasa (Boleh Laras)</span><b id="vNisab">${M.rm(c.nisab, 0)}</b></div><input class="f-range" type="range" id="slNisab" min="20000" max="40000" step="500" value="${c.nisab}"></div>
          <div id="zkOut" class="two">
            <div class="kpi" style="box-shadow:none;background:var(--surface-2)">
              <div class="k">Zakat Pendapatan</div>
              <div class="v num secret" style="font-size:19px">${M.rm(zk.zakatIncomeMo, 0)}<span class="tiny muted">/bln</span></div>
              <div class="tiny muted">${zk.incEligible ? M.rm(zk.zakatIncomeYr, 0) + '/thn (Wajib)' : 'Belum capai nisab'}</div>
            </div>
            <div class="kpi" style="box-shadow:none;background:var(--surface-2)">
              <div class="k">Zakat Simpanan</div>
              <div class="v num secret" style="font-size:19px">${M.rm(zk.zakatSavings, 0)}</div>
              <div class="tiny muted">${zk.savEligible ? 'Capai nisab (jika cukup haul)' : 'Belum capai nisab'}</div>
            </div>
          </div>
        </section>
      </div>
    </div>`;
  }

  return `${head('Perancang Kewangan', 'Bajet 50/30/20, Peta 6 Peringkat & Kalkulator Pintar', monthSwitch() + topTools())}${subtabs}${content}`;
};
AFTER.planner = () => {
  if (ui.planTab !== 'kalkulator') return;
  const bind = (id, key, fmt, onChange) => {
    const el = $(id);
    if (!el) return;
    el.oninput = () => { ui.calc[key] = parseFloat(el.value); onChange(); };
  };
  const updComp = () => {
    const c = ui.calc;
    $('#vInit').textContent = M.rm(c.init, 0);
    $('#vMonthly').textContent = M.rm(c.monthly, 0) + '/bln';
    $('#vYears').textContent = c.years + ' tahun';
    $('#vRate').textContent = c.rate + '%';
    const cf = S.compoundForecast(c.init, c.monthly, c.rate, c.years);
    $('#cfOut').innerHTML = `
      <div class="two" style="margin-bottom:12px">
        <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Jumlah Masa Depan</div><div class="v num pos" style="font-size:20px">${M.rm(cf.total, 0)}</div><div class="tiny muted">Modal ${M.rm(cf.contrib, 0)}</div></div>
        <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Untung Kompaun</div><div class="v num" style="font-size:20px;color:var(--primary-2)">+${M.rm(cf.profit, 0)}</div><div class="tiny muted">${Math.round((cf.profit / Math.max(1, cf.total)) * 100)}% ialah dividen!</div></div>
      </div>${compoundChart(cf.series)}
      <div class="row between tiny muted" style="margin-top:4px"><span><span style="color:var(--primary)">▬</span> Jumlah Nilai</span><span><span style="color:var(--accent)">┄</span> Modal Sendiri</span></div>`;
  };
  bind('#slInit', 'init', null, updComp);
  bind('#slMonthly', 'monthly', null, updComp);
  bind('#slYears', 'years', null, updComp);
  bind('#slRate', 'rate', null, updComp);
  bind('#slRet', 'retireExp', null, () => {
    const v = ui.calc.retireExp;
    $('#vRet').textContent = M.rm(v, 0) + '/bln';
    $('#retOut .v').textContent = M.rm(v * 12 * 25, 0);
  });
  bind('#slNisab', 'nisab', null, () => {
    const bal = M.accountBalances(D);
    const st = M.monthStats(D, ui.month);
    const zk = S.zakatCalc(st.income || D.settings.monthlyIncome || 4500, M.liquidTotal(D, bal), ui.calc.nisab);
    $('#vNisab').textContent = M.rm(ui.calc.nisab, 0);
    $('#zkOut').innerHTML = `
      <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Zakat Pendapatan</div><div class="v num secret" style="font-size:19px">${M.rm(zk.zakatIncomeMo, 0)}<span class="tiny muted">/bln</span></div><div class="tiny muted">${zk.incEligible ? M.rm(zk.zakatIncomeYr, 0) + '/thn (Wajib)' : 'Belum capai nisab'}</div></div>
      <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Zakat Simpanan</div><div class="v num secret" style="font-size:19px">${M.rm(zk.zakatSavings, 0)}</div><div class="tiny muted">${zk.savEligible ? 'Capai nisab (jika cukup haul)' : 'Belum capai nisab'}</div></div>`;
  });
};

// ======================================================================= KEKAYAAN + SNOWBALL VS AVALANCHE
VIEWS.wealth = () => {
  const bal = M.accountBalances(D);
  const nw = M.netWorth(D, bal);
  const strat = S.debtStrategies(D, ui.calc.extraDebt);
  return `
  ${head('Akaun & Kekayaan', 'Baki akaun, matlamat, strategi hutang & aset', topTools())}
  <section class="hero">
    <div class="label">NILAI BERSIH (NET WORTH)</div>
    <div class="big num secret">${M.rm(nw.total)}</div>
    <div class="hint">(Baki akaun + Aset) − Jumlah Hutang</div>
    <div class="trio"><div><small>Akaun</small><b class="num secret">${M.rm(nw.accounts, 0)}</b></div><div><small>Aset</small><b class="num secret">${M.rm(nw.assets, 0)}</b></div><div><small>Hutang</small><b class="num secret">-${M.rm(nw.debts, 0)}</b></div></div>
  </section>

  <section class="card">
    <h2>🏦 Baki Semua Akaun <button class="link" data-nav="accounts">Urus Akaun →</button></h2>
    <div class="acc-strip">${D.accounts.filter(a => !a.archived).map(a => `<button class="acc-card" style="--c:${esc(a.color || '#00E5A0')}" data-act="reconcile" data-id="${a.id}"><div class="n ellipsis">${esc(a.name)}</div><div class="b num secret ${bal[a.id] < 0 ? 'neg' : ''}">${M.rm(bal[a.id])}</div><div class="tiny muted">${M.ACC_TYPES[a.type] || ''}</div></button>`).join('')}</div>
  </section>

  ${strat ? `<section class="card glow-card">
    <h2>⚔️ Simulator Bebas Hutang: Snowball vs Avalanche</h2>
    <p class="tiny muted" style="margin-top:0">Uji kesan menambah bayaran tambahan bulanan — baki ansuran hutang yang selesai akan automatik digulung ke hutang seterusnya!</p>
    <div class="slider-row"><div class="sl-head"><span>Bayaran Tambahan Bulanan</span><b id="vExDebt">+${M.rm(ui.calc.extraDebt, 0)}/bln</b></div><input class="f-range" type="range" id="slExDebt" min="0" max="1500" step="50" value="${ui.calc.extraDebt}"></div>
    <div id="debtSimOut">${renderDebtSim(strat)}</div>
  </section>` : ''}

  <div class="grid-2" style="margin-top:16px">
    <section class="card"><h2>🎯 Matlamat Simpanan <button class="link" data-act="editGoal">+ Tambah</button></h2>
      ${D.goals.length ? D.goals.map(g => {
        const saved = M.goalSaved(D, g), p = g.target ? saved / g.target : 0;
        let need = '';
        if (g.deadline && p < 1) {
          const months = Math.max(1, (new Date(g.deadline) - new Date()) / (864e5 * 30.44));
          need = `Perlu ${M.rm((g.target - saved) / months, 0)}/bln hingga ${M.fmtDate(g.deadline)}`;
        }
        return `<div style="padding:11px 0;border-bottom:1px solid var(--line)">
          <div class="row between"><button class="row" data-act="editGoal" data-id="${g.id}" style="text-align:left"><span class="ico">${esc(g.icon || '🎯')}</span><span><b>${esc(g.name)}</b><br><span class="small muted num secret">${M.rm(saved, 0)} / ${M.rm(g.target, 0)}</span></span></button>
          <span class="badge ${p >= 1 ? 'ok' : 'info'}">${Math.round(p * 100)}%</span></div>
          <div class="bar" style="margin:8px 0 6px"><span style="width:${Math.min(100, p * 100)}%"></span></div>
          <div class="row between tiny"><span class="muted">${p >= 1 ? '✅ Tercapai!' : need}</span><button class="btn sm primary" data-act="goalAdd" data-id="${g.id}">+ Simpan</button></div>
        </div>`;
      }).join('') : `<div class="empty small">Cth: Tabung Kecemasan (6 bulan), Umrah, Cukai Jalan, Deposit Rumah.</div>`}
    </section>

    <section class="card"><h2>💳 Penjejak Hutang <button class="link" data-act="editDebt">+ Tambah</button></h2>
      ${D.debts.length ? D.debts.map(d => {
        const b = M.debtBalance(D, d), p = d.startBalance ? 1 - b / d.startBalance : 0;
        const po = M.payoff(b, +d.monthly, +d.rate);
        const end = isFinite(po.months) ? M.monthLabel(M.addMonths(M.curMonth(), po.months)) : '—';
        return `<div style="padding:11px 0;border-bottom:1px solid var(--line)">
          <div class="row between"><button class="row" data-act="editDebt" data-id="${d.id}" style="text-align:left"><span class="ico">💳</span><span><b>${esc(d.name)}</b><br><span class="small muted">${esc(d.kind || '')} · ${M.rm(d.monthly, 0)}/bln${d.rate ? ` · ${d.rate}%` : ''}</span></span></button>
          <span class="num secret" style="font-weight:700">${M.rm(b, 0)}</span></div>
          <div class="bar" style="margin:8px 0 6px"><span style="width:${Math.min(100, p * 100)}%"></span></div>
          <div class="row between tiny"><span class="muted">${b <= 0 ? '🎉 Selesai!' : `${Math.round(p * 100)}% dibayar · bebas ${end}${po.interest ? ` · faedah ~${M.rm(po.interest, 0)}` : ''}`}</span><button class="btn sm" data-act="debtPay" data-id="${d.id}">Bayar</button></div>
          ${b > 0 && po.points.length > 2 ? `<div style="margin-top:6px">${spark(po.points)}<div class="row between tiny muted"><span>Sekarang</span><span>Susut baki</span><span>${end}</span></div></div>` : ''}
        </div>`;
      }).join('') : `<div class="empty small">Rekod PTPTN, kad kredit, pinjaman kereta untuk aktifkan Simulator Snowball vs Avalanche.</div>`}
    </section>
  </div>

  <section class="card"><h2>🌙 Templat Tabung Musim Malaysia (1-Klik Sinking Fund)</h2>
    <p class="tiny muted" style="margin-top:0">Asingkan jumlah kecil setiap bulan supaya perbelanjaan tahunan besar (Raya, Cukai Jalan, Servis Kereta) tidak mengganggu bajet gaji anda.</p>
    <div class="preset-grid">
      ${A.SINKING_PRESETS.map((p, i) => `<button class="preset-card" data-act="addSinking" data-i="${i}">
        <div class="row between"><span style="font-size:20px">${p.icon}</span><span class="badge info">${M.rm(p.target / p.months, 0)}/bln</span></div>
        <div style="font-weight:700;font-size:13px;margin-top:6px">${esc(p.name)}</div>
        <div class="tiny muted" style="margin-top:2px">Sasaran ${M.rm(p.target, 0)} · ${p.months} bln</div>
      </button>`).join('')}
    </div>
  </section>

  <section class="card"><h2>🏠 Aset Lain <button class="link" data-act="editAsset">+ Tambah</button></h2>
    ${D.assets.length ? `<div class="list">${D.assets.map(a => `<button class="item" data-act="editAsset" data-id="${a.id}"><div class="ico">${{ Hartanah: '🏠', Kenderaan: '🚗', Pelaburan: '📈', Emas: '🪙', KWSP: '🏦' }[a.kind] || '📦'}</div><div class="grow"><div class="t1">${esc(a.name)}</div><div class="t2">${esc(a.kind)}${a.updated ? ' · ' + M.fmtDate(a.updated) : ''}</div></div><div class="amt num secret">${M.rm(a.value, 0)}</div></button>`).join('')}</div>`
      : `<div class="empty small">Hartanah, KWSP, emas fizikal, kenderaan — nilai anggaran semasa.</div>`}
  </section>`;
};

function renderDebtSim(s) {
  const avaWin = s.avalanche.interest <= s.snowball.interest;
  const saveM = Math.max(0, s.baseline.months - s.avalanche.months);
  const saveInt = Math.max(0, s.baseline.interest - s.avalanche.interest);
  return `<div class="compare-grid">
    <div class="compare-box ${!avaWin ? 'win' : ''}">
      <div class="row between tiny"><b>❄️ Snowball</b><span class="muted">Baki kecil dulu</span></div>
      <div class="num" style="font-size:20px;font-weight:700;margin:6px 0 2px">${s.snowball.months} bulan</div>
      <div class="tiny muted secret">Anggaran faedah: ${M.rm(s.snowball.interest, 0)}</div>
      <div class="tiny" style="margin-top:6px;color:var(--primary-2)">Tamat dulu: ${esc(s.snowball.order[0]?.name || '—')}</div>
    </div>
    <div class="compare-box ${avaWin ? 'win' : ''}">
      <div class="row between tiny"><b>🏔️ Avalanche</b><span class="badge ok">Paling Jimat</span></div>
      <div class="num" style="font-size:20px;font-weight:700;margin:6px 0 2px">${s.avalanche.months} bulan</div>
      <div class="tiny muted secret">Anggaran faedah: ${M.rm(s.avalanche.interest, 0)}</div>
      <div class="tiny" style="margin-top:6px;color:var(--primary)">Fokus faedah tertinggi dahulu</div>
    </div>
  </div>
  ${ui.calc.extraDebt > 0 ? `<div class="info-box tiny" style="margin-top:10px;margin-bottom:0">🚀 Dengan tambahan <b>${M.rm(ui.calc.extraDebt, 0)}/bln</b>, anda bebas hutang <b>${saveM} bulan lebih awal</b> dan jimat faedah sekitar <b>${M.rm(saveInt, 0)}</b>!</div>` : ''}`;
}
AFTER.wealth = () => {
  const sl = $('#slExDebt');
  if (!sl) return;
  sl.oninput = () => {
    ui.calc.extraDebt = parseFloat(sl.value);
    $('#vExDebt').textContent = '+' + M.rm(ui.calc.extraDebt, 0) + '/bln';
    const strat = S.debtStrategies(D, ui.calc.extraDebt);
    if (strat) $('#debtSimOut').innerHTML = renderDebtSim(strat);
  };
};

// ======================================================================= STUDIO UNIK WANGKU (ELEMEN KEPELBAGAIAN & GAMIFIKASI)
VIEWS.studio = () => {
  const tab = ui.studioTab || 'wrapped';
  const gm = S.gamification(D, ui.month);
  const subtabs = `<div class="subtabs">
    <button class="${tab === 'wrapped' ? 'on' : ''}" data-act="studioTab" data-v="wrapped">✨ Persona & Wrapped</button>
    <button class="${tab === 'impuls' ? 'on' : ''}" data-act="studioTab" data-v="impuls">🧊 Peti Sejuk Impuls</button>
    <button class="${tab === 'masakerja' ? 'on' : ''}" data-act="studioTab" data-v="masakerja">⏳ Kos Masa Kerja</button>
    <button class="${tab === 'cabaran' ? 'on' : ''}" data-act="studioTab" data-v="cabaran">🎮 Cabaran & XP</button>
    <button class="${tab === 'split' ? 'on' : ''}" data-act="studioTab" data-v="split">🍽️ Bahagi Bil</button>
  </div>`;

  let body = '';
  if (tab === 'wrapped') {
    const w = S.monthlyWrapped(D, ui.month);
    body = `
    <div class="grid-2">
      <section class="wrapped-card">
        <div class="row between">
          <span class="badge" style="background:rgba(255,255,255,.16);color:#fff;border:1px solid rgba(255,255,255,.25)">WANGKU WRAPPED · ${M.monthLabel(ui.month).toUpperCase()}</span>
          <span style="font-size:28px">${w.persona.icon}</span>
        </div>
        <div style="margin-top:12px">
          <div class="tiny" style="opacity:.8">PERSONA KEWANGAN BULAN INI</div>
          <h2 style="font-size:26px;margin:4px 0 6px;color:#fff">${esc(w.persona.title)}</h2>
          <span class="badge ok" style="background:rgba(0,229,160,.2);color:#7CFFD4">${esc(w.persona.badge)}</span>
          <p class="small" style="opacity:.9;margin:10px 0 0">${esc(w.persona.desc)}</p>
        </div>
        <div class="wrapped-grid">
          <div class="wrapped-stat"><small>Kategori Teratas</small><b class="ellipsis">${esc(w.topCat)}</b><span class="tiny secret" style="opacity:.78">${w.topAmt ? M.rm(w.topAmt, 0) : '—'}</span></div>
          <div class="wrapped-stat"><small>Hari Paling Boros</small><b>${esc(w.peakDay)}</b><span class="tiny secret" style="opacity:.78">${w.peakDayAmt ? M.rm(w.peakDayAmt, 0) : '—'}</span></div>
          <div class="wrapped-stat"><small>Purata Belanja / Hari</small><b class="secret">${M.rm(w.avgDaily, 0)}</b><span class="tiny" style="opacity:.78">${w.txCount} transaksi</span></div>
          <div class="wrapped-stat"><small>Impuls Ditumpaskan</small><b class="secret">${M.rm(w.beatenAmt, 0)}</b><span class="tiny" style="opacity:.78">Skor: ${w.score ?? '–'}/100</span></div>
        </div>
        <button class="btn block" style="margin-top:16px;background:rgba(255,255,255,.16);color:#fff;border-color:rgba(255,255,255,.28)" data-act="copyWrapped">📋 Salin Kad Wrapped untuk Dikongsi</button>
      </section>

      <section class="card" style="margin-top:0">
        <h2>🏆 Profil Tahap & Lencana</h2>
        <div class="row between" style="margin-bottom:8px">
          <div class="row"><span class="ico" style="font-size:24px">${gm.rank.icon}</span><div><b>Lv.${gm.rank.lv} · ${gm.rank.name}</b><div class="tiny muted">🔥 Streak aktif ${gm.streak} hari · ${gm.xp} XP</div></div></div>
          <span class="badge accent">${gm.badges.filter(b => b.ok).length}/${gm.badges.length} lencana</span>
        </div>
        ${goodProgress(gm.pctNext / 100)}
        <div class="two" style="margin-top:14px">
          ${gm.badges.map(b => `<div class="kpi" style="box-shadow:none;background:${b.ok ? 'var(--primary-soft)' : 'var(--surface-2)'};border-color:${b.ok ? 'color-mix(in srgb, var(--primary) 35%, transparent)' : 'var(--line)'};opacity:${b.ok ? 1 : .58}">
            <div style="font-size:22px">${b.icon}</div>
            <div style="font-weight:700;font-size:13px;margin-top:4px">${b.name}</div>
            <div class="tiny muted">${b.desc}</div>
          </div>`).join('')}
        </div>
      </section>
    </div>`;
  } else if (tab === 'impuls') {
    const items = D.impulseVault || [];
    const cooling = items.filter(x => x.status === 'cooling');
    const skipped = items.filter(x => x.status === 'skipped');
    const savedTotal = skipped.reduce((s, x) => s + (+x.price || 0), 0);
    body = `
    <div class="grid-2">
      <section class="card glow-card" style="margin-top:0">
        <h2>🧊 Peti Sejuk Impuls 24-Jam <button class="btn sm primary" data-act="addImpulse">+ Bekukan Item</button></h2>
        <p class="small muted" style="margin-top:0">Teringin beli sesuatu di Shopee / TikTok Shop? Bekukan di sini selama 24–72 jam. Sains kewangan tingkah laku membuktikan 70% keinginan impuls hilang selepas 24 jam!</p>
        <div class="two" style="margin-bottom:14px">
          <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Wang Diselamatkan</div><div class="v num pos secret" style="font-size:21px">${M.rm(savedTotal, 0)}</div><div class="tiny muted">${skipped.length} impuls ditumpaskan</div></div>
          <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Sedang Disejukkan</div><div class="v num" style="font-size:21px;color:var(--primary-2)">${cooling.length} item</div><div class="tiny muted">Tarik nafas sebelum beli</div></div>
        </div>
        ${cooling.length ? cooling.map(x => {
          const leftMs = (x.createdAt + (x.coolHours || 24) * 3600000) - Date.now();
          const ready = leftMs <= 0;
          const hrsLeft = Math.max(0, Math.ceil(leftMs / 3600000));
          const wc = S.workHoursCost(D, x.price, ui.month);
          return `<div class="impulse-item ${ready ? 'ready' : ''}">
            <div class="row between">
              <div><b>${esc(x.name)}</b><div class="tiny muted">${esc(x.reason || 'Keinginan spontan')}</div></div>
              <div class="num secret" style="font-weight:700;font-size:17px">${M.rm(x.price, 0)}</div>
            </div>
            <div class="row between tiny" style="margin:8px 0">
              <span class="badge ${ready ? 'ok' : 'info'}">${ready ? '✅ Tempoh sejuk tamat — buat keputusan' : `❄️ Baki ~${hrsLeft} jam lagi`}</span>
              <span class="muted">${wc.hours ? `⏳ ${wc.hours.toFixed(1)} jam kerja · 10thn ≈ ${M.rm(wc.future10y, 0)}` : `10thn ASB ≈ ${M.rm(wc.future10y, 0)}`}</span>
            </div>
            <div class="two">
              <button class="btn sm primary" data-act="skipImpulse" data-id="${x.id}">🎉 Tak Jadi Beli (+60 XP)</button>
              <button class="btn sm" data-act="buyImpulse" data-id="${x.id}">🛒 Beli & Rekod</button>
            </div>
          </div>`;
        }).join('') : `<div class="empty small"><div class="big">🧊</div>Peti sejuk kosong! Tekan <b>+ Bekukan Item</b> bila rasa teringin beli barang bukan keperluan.</div>`}
      </section>

      <section class="card" style="margin-top:0">
        <h2>🏆 Rekod Kemenangan Anti-Impuls</h2>
        ${skipped.length ? `<div class="list">${skipped.map(x => `<div class="item"><div class="ico">🎉</div><div class="grow"><div class="t1">${esc(x.name)}</div><div class="t2">Berjaya dielakkan · jimat masa depan ~${M.rm(x.price * Math.pow(1.055, 10), 0)}</div></div><div class="amt num pos secret">+${M.rm(x.price, 0)}</div></div>`).join('')}</div>`
          : '<div class="empty small">Apabila anda memilih “Tak Jadi Beli”, jumlah wang yang diselamatkan akan direkod di sini sebagai trofi!</div>'}
      </section>
    </div>`;
  } else if (tab === 'masakerja') {
    const rate = S.hourlyRate(D, ui.month);
    const price = ui.calc.testPrice || 250;
    const wc = S.workHoursCost(D, price, ui.month);
    body = `
    <div class="grid-2">
      <section class="card glow-card" style="margin-top:0">
        <h2>⏳ Berbaloi Ke Beli Ni? (Kos Masa Kerja)</h2>
        <p class="small muted" style="margin-top:0">Tukar harga barang daripada RM kepada <b>jam sebenar hidup & kerja anda</b> — teknik psikologi kewangan paling berkesan untuk hentikan pembaziran.</p>
        <div class="slider-row"><div class="sl-head"><span>Harga Barang Impian</span><b id="vTestP">${M.rm(price, 0)}</b></div><input class="f-range" type="range" id="slTestP" min="10" max="5000" step="10" value="${price}"></div>
        <div id="wcOut">
          <div class="two" style="margin-top:12px">
            <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Masa Hidup Dikorbankan</div><div class="v num" style="color:var(--accent)">${rate ? wc.hours.toFixed(1) + ' jam' : 'Tetapkan gaji'}</div><div class="tiny muted">${rate ? `≈ ${wc.days.toFixed(1)} hari bekerja (8 jam/hari)` : 'Perlukan pendapatan bulanan'}</div></div>
            <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Jika Dilabur 10 Thn (5.5%)</div><div class="v num pos">${M.rm(wc.future10y, 0)}</div><div class="tiny muted">Kos peluang sebenar anda</div></div>
          </div>
        </div>
        <button class="btn block primary" style="margin-top:14px" data-act="freezePrice">🧊 Sejukkan Barang Ini 24 Jam</button>
      </section>

      <section class="card" style="margin-top:0">
        <h2>⚙️ Tetapan Kadar Masa Anda</h2>
        <div class="info-box">Kadar gaji sejam anda sekarang: <b class="num secret">${rate ? M.rm(rate) + '/jam' : 'Belum dikira'}</b><br><span class="tiny">Dikira daripada pendapatan bulan ini / anggaran gaji bersih dibahagi jam kerja bulanan.</span></div>
        <label class="f"><span>Jam kerja sebulan (standard: 160 jam)</span><input class="input num" type="number" id="workHrsIn" min="20" max="320" value="${D.settings.workHours || 160}"></label>
        <button class="btn block" data-act="incomeSet">Ubah Anggaran Gaji Bulanan</button>
      </section>
    </div>`;
  } else if (tab === 'split') {
    const sp = ui.split;
    const base = Number(sp.total) || 0;
    const svcAmt = sp.svc ? base * 0.10 : 0;
    const sstAmt = sp.sst ? base * 0.06 : 0;
    const grand = base + svcAmt + sstAmt;
    const ppl = Math.max(1, parseInt(sp.people, 10) || 1);
    const each = grand / ppl;
    body = `
    <div class="grid-2">
      <section class="card glow-card" style="margin-top:0">
        <h2>🍽️ Kalkulator Bahagi Bil Makan (Split Bill)</h2>
        <p class="small muted" style="margin-top:0">Kira bahagian setiap rakan termasuk Caj Servis 10% & SST 6%, salin mesej WhatsApp, dan terus rekod bahagian anda sahaja ke WangKu!</p>
        <label class="f"><span>Nama kedai / acara</span><input class="input" id="spPlace" value="${esc(sp.place)}" placeholder="cth: Makan Malam Restoran"></label>
        <div class="two">
          <label class="f amount-wrap"><span class="cur" style="top:63%">RM</span><span>Jumlah Bil Asal</span><input class="input num" id="spTotal" inputmode="decimal" value="${sp.total}"></label>
          <label class="f"><span>Bilangan Orang</span><input class="input num" type="number" id="spPpl" min="1" max="50" value="${ppl}"></label>
        </div>
        <div class="row wrap" style="gap:14px;margin-bottom:8px">
          <label class="check" style="margin:0"><input type="checkbox" id="spSvc" ${sp.svc ? 'checked' : ''}> Caj Servis (+10%)</label>
          <label class="check" style="margin:0"><input type="checkbox" id="spSst" ${sp.sst ? 'checked' : ''}> SST (+6%)</label>
        </div>
      </section>
      <section class="card" style="margin-top:0">
        <h2>💰 Ringkasan Bahagian</h2>
        <div id="spOut">
          <div class="kpi" style="box-shadow:none;background:var(--primary-soft);border-color:color-mix(in srgb,var(--primary) 35%,transparent);margin-bottom:12px">
            <div class="k">Bayaran Setiap Seorang (${ppl} orang)</div>
            <div class="v num" style="font-size:30px;color:var(--primary)">${M.rm(each)}</div>
            <div class="tiny muted">Jumlah keseluruhan: ${M.rm(grand)} (Servis ${M.rm(svcAmt)} · SST ${M.rm(sstAmt)})</div>
          </div>
        </div>
        <div class="stack">
          <button class="btn primary block" data-act="logMySplit">✓ Rekod Bahagian Saya (${M.rm(each)}) ke WangKu</button>
          <button class="btn block" data-act="copySplit">📋 Salin Mesej Kutipan WhatsApp</button>
        </div>
      </section>
    </div>`;
  } else {
    // Sub-tab 4: Cabaran Simpanan Mikro
    const rm10 = new Set(D.challenges?.rm10 || []);
    const ns = new Set(D.challenges?.noSpend || []);
    body = `
    <div class="grid-2">
      <section class="card glow-card" style="margin-top:0">
        <h2>💵 Cabaran 30 Petak RM10 <span class="badge ok">${M.rm(rm10.size * 10, 0)} / RM300</span></h2>
        <p class="tiny muted" style="margin-top:0">Setiap kali anda asingkan RM10 (atau duit baki), ketik satu petak di bawah untuk menyalakannya (+20 XP setiap petak!).</p>
        ${goodProgress(rm10.size / 30)}
        <div class="tile-grid">
          ${Array.from({ length: 30 }, (_, i) => {
            const n = i + 1, on = rm10.has(n);
            return `<button class="tile ${on ? 'done' : ''}" data-act="toggleChal" data-c="rm10" data-n="${n}">${on ? '✓' : 'RM10'}</button>`;
          }).join('')}
        </div>
      </section>

      <section class="card" style="margin-top:0">
        <h2>🧘 Cabaran 14 Hari Tanpa Belanja Kehendak <span class="badge info">${ns.size}/14 hari</span></h2>
        <p class="tiny muted" style="margin-top:0">Berjaya lalui satu hari penuh tanpa beli kopi mahal, shopping online atau belanja kehendak? Ketik petak hari (+25 XP!).</p>
        ${goodProgress(ns.size / 14)}
        <div class="tile-grid" style="grid-template-columns:repeat(7,1fr)">
          ${Array.from({ length: 14 }, (_, i) => {
            const n = i + 1, on = ns.has(n);
            return `<button class="tile ${on ? 'done' : ''}" data-act="toggleChal" data-c="noSpend" data-n="${n}">${on ? '🔥' : 'H' + n}</button>`;
          }).join('')}
        </div>
        <div class="info-box tiny" style="margin-top:14px;margin-bottom:0">💡 Kajian kewangan tingkah laku menunjukkan gamifikasi mikro seperti ini meningkatkan konsistensi menabung sehingga 2.4× lebih tinggi berbanding bajet tradisional!</div>
      </section>
    </div>`;
  }

  return `${head('Studio Unik WangKu', 'Persona, Anti-Impuls, Kos Masa Kerja & Gamifikasi', monthSwitch() + topTools())}${subtabs}${body}`;
};
AFTER.studio = () => {
  if (ui.studioTab === 'masakerja') {
    const sl = $('#slTestP');
    if (sl) sl.oninput = () => {
      ui.calc.testPrice = parseFloat(sl.value);
      const rate = S.hourlyRate(D, ui.month);
      const wc = S.workHoursCost(D, ui.calc.testPrice, ui.month);
      $('#vTestP').textContent = M.rm(ui.calc.testPrice, 0);
      $('#wcOut').innerHTML = `<div class="two" style="margin-top:12px">
        <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Masa Hidup Dikorbankan</div><div class="v num" style="color:var(--accent)">${rate ? wc.hours.toFixed(1) + ' jam' : 'Tetapkan gaji'}</div><div class="tiny muted">${rate ? `≈ ${wc.days.toFixed(1)} hari bekerja (8 jam/hari)` : 'Perlukan pendapatan bulanan'}</div></div>
        <div class="kpi" style="box-shadow:none;background:var(--surface-2)"><div class="k">Jika Dilabur 10 Thn (5.5%)</div><div class="v num pos">${M.rm(wc.future10y, 0)}</div><div class="tiny muted">Kos peluang sebenar anda</div></div>
      </div>`;
    };
    const wh = $('#workHrsIn');
    if (wh) wh.onchange = async () => { D.settings.workHours = Math.max(20, Math.min(320, +wh.value || 160)); await commit('Jam kerja disimpan ✓'); };
  }
  if (ui.studioTab === 'split') {
    const updSp = () => {
      ui.split.place = $('#spPlace').value;
      ui.split.total = parseFloat($('#spTotal').value) || 0;
      ui.split.people = Math.max(1, parseInt($('#spPpl').value, 10) || 1);
      ui.split.svc = $('#spSvc').checked;
      ui.split.sst = $('#spSst').checked;
      const base = ui.split.total;
      const svcAmt = ui.split.svc ? base * 0.1 : 0;
      const sstAmt = ui.split.sst ? base * 0.06 : 0;
      const grand = base + svcAmt + sstAmt;
      const each = grand / ui.split.people;
      $('#spOut').innerHTML = `<div class="kpi" style="box-shadow:none;background:var(--primary-soft);border-color:color-mix(in srgb,var(--primary) 35%,transparent);margin-bottom:12px">
        <div class="k">Bayaran Setiap Seorang (${ui.split.people} orang)</div>
        <div class="v num" style="font-size:30px;color:var(--primary)">${M.rm(each)}</div>
        <div class="tiny muted">Jumlah keseluruhan: ${M.rm(grand)} (Servis ${M.rm(svcAmt)} · SST ${M.rm(sstAmt)})</div>
      </div>`;
      const btn = $('[data-act="logMySplit"]');
      if (btn) btn.textContent = `✓ Rekod Bahagian Saya (${M.rm(each)}) ke WangKu`;
    };
    ['#spPlace', '#spTotal', '#spPpl'].forEach(id => { const el = $(id); if (el) el.oninput = updSp; });
    ['#spSvc', '#spSst'].forEach(id => { const el = $(id); if (el) el.onchange = updSp; });
  }
};

// ======================================================================= AUTOMASI BANK & PETI MASUK AUTO
VIEWS.auto = () => {
  const tab = ui.autoTab || 'inbox';
  const inbox = D.inbox || [];
  const accOpts = D.accounts.filter(a => !a.archived).map(a => [a.id, a.name]);
  const subtabs = `<div class="subtabs">
    <button class="${tab === 'inbox' ? 'on' : ''}" data-act="autoTab" data-v="inbox">📥 Peti Masuk Auto (${inbox.length})</button>
    <button class="${tab === 'csv' ? 'on' : ''}" data-act="autoTab" data-v="csv">📄 Import Penyata CSV</button>
    <button class="${tab === 'setup' ? 'on' : ''}" data-act="autoTab" data-v="setup">🔗 Sambung Notifikasi Bank</button>
  </div>`;

  let body = '';
  if (tab === 'inbox') {
    body = `
    ${nativePlugin() ? `<div class="inbox-banner" style="margin-bottom:14px"><div style="font-size:24px">📱</div><div class="grow small"><b>App Android Natif WangKu Aktif</b><br><span class="tiny muted">Notifikasi MAE/CIMB/TnG diproses 100% dalam telefon anda (luar talian & Anti-OTP).</span></div><button class="btn sm primary" data-act="openNativeNotif">Tetapan Akses</button></div>` : ''}
    <div class="grid-2">
      <section class="card glow-card" style="margin-top:0">
        <h2>📥 Peti Masuk Menunggu Semakan ${inbox.length ? `<button class="btn sm primary" data-act="approveAllInbox">✓ Sahkan Semua (${inbox.length})</button>` : ''}</h2>
        <div class="row between wrap" style="margin-bottom:8px;gap:6px">
          <span class="badge ok">🛡️ Penapis Anti-OTP / Anti-TAC Aktif</span>
          <span class="tiny muted">Kod TAC/OTP/CVV disekat automatik</span>
        </div>
        <p class="tiny muted" style="margin-top:0">Transaksi yang masuk automatik dari notifikasi bank (MAE/CIMB/TnG), Gmail, atau CSV akan singgah di sini untuk semakan 1-ketik supaya tiada rekod berganda.</p>
        ${inbox.length ? inbox.map(it => {
          const cats = D.categories.filter(c => c.type === (it.type === 'income' ? 'income' : 'expense') && !c.system && !c.archived);
          return `<div class="inbox-item" data-inbid="${it.id}">
            <div class="row between">
              <div>
                <span class="badge ${it.type === 'income' ? 'ok' : 'info'}">${it.type === 'income' ? 'Masuk' : it.type === 'transfer' ? 'Pindahan' : 'Keluar'} · ${esc(it.source || 'Auto')}</span>
                <div style="font-weight:700;margin-top:5px">${esc(it.note)}</div>
                <div class="tiny muted">${M.fmtDateLong(it.date)}</div>
              </div>
              <div class="num secret ${it.type === 'income' ? 'pos' : ''}" style="font-size:19px;font-weight:700">${it.type === 'income' ? '+' : '-'}${M.rm(it.amount)}</div>
            </div>
            ${it.raw ? `<div class="raw-quote">${esc(it.raw)}</div>` : ''}
            <div class="two" style="margin-top:8px">
              <select class="input tiny inb-acc" data-id="${it.id}" style="padding:7px 10px;font-size:12.5px">${opt(accOpts, it.accountId || accOpts[0]?.[0])}</select>
              ${it.type !== 'transfer' ? `<select class="input tiny inb-cat" data-id="${it.id}" style="padding:7px 10px;font-size:12.5px">${opt(cats.map(c => [c.id, c.icon + ' ' + c.name]), it.categoryId || cats[0]?.id)}</select>` : '<div class="tiny muted" style="align-self:center">Pindahan akaun</div>'}
            </div>
            <div class="two" style="margin-top:8px">
              <button class="btn sm primary" data-act="approveInbox" data-id="${it.id}">✓ Sahkan & Rekod</button>
              <button class="btn sm danger" data-act="dropInbox" data-id="${it.id}">✕ Abaikan</button>
            </div>
          </div>`;
        }).join('') : `<div class="empty small"><div class="big">✅</div>Peti masuk bersih! Semua transaksi automatik telah disahkan.</div>`}
      </section>

      <section class="card" style="margin-top:0">
        <h2>🧪 Tampal / Uji Notifikasi Bank</h2>
        <p class="tiny muted" style="margin-top:0">Salin sebarang notifikasi/SMS/e-mel bank (boleh tampal banyak baris serentak) — enjin WangKu akan ekstrak jumlah RM, arah masuk/keluar, bank & kategori secara automatik.</p>
        <div class="chips" style="margin-bottom:10px">
          ${A.SAMPLE_NOTIFS.map((n, i) => `<button class="chip" data-act="trySampleNotif" data-i="${i}">+ Cuba ${n.bank}</button>`).join('')}
        </div>
        <form id="pasteBankF">
          <textarea class="input" id="pasteBankTxt" rows="4" placeholder="Contoh:&#10;RM18.50 paid to ZUS COFFEE KLCC via DuitNow QR from MAE.&#10;You have received RM450.00 from AHMAD via DuitNow."></textarea>
          <button class="btn primary block" style="margin-top:10px">⚡ Ekstrak ke Peti Masuk Auto</button>
        </form>
      </section>
    </div>`;
  } else if (tab === 'csv') {
    body = `
    <section class="card glow-card" style="margin-top:0">
      <h2>📄 Import Penyata Bank Malaysia (CSV)</h2>
      <p class="small muted" style="margin-top:0">Muat turun penyata CSV daripada <b>Maybank2u, CIMB Clicks, TnG eWallet, RHB atau GXBank</b> dan muat naik di sini. WangKu akan mengesan lajur Tarikh, Butiran, Debit/Kredit dan menapis transaksi pendua secara automatik.</p>
      <label class="f"><span>Pilih Akaun Bank Sasaran</span><select class="input" id="csvAcc">${opt(accOpts, accOpts[0]?.[0])}</select></label>
      <label class="btn primary block" style="cursor:pointer">📂 Pilih Fail Penyata (.csv)<input type="file" accept=".csv,text/csv" id="csvFileIn" hidden></label>
      <div class="info-box tiny" style="margin-top:12px;margin-bottom:0">🔒 Semua pemprosesan fail CSV berlaku 100% dalam pelayar telefon/komputer anda — fail penyata anda tidak pernah dihantar ke mana-mana pelayan luar.</div>
    </section>`;
  } else {
    const url = D.sync.url || 'https://script.google.com/macros/s/URL_WEB_APP_ANDA/exec';
    const key = D.sync.webhookKey || 'KLIK_JANA_KUNCI_DI_BAWAH';
    const samplePayload = JSON.stringify({ action: 'ingest', key, source: '{not_app_name}', text: '{notification}' }, null, 2);
    body = `
    <div class="grid-2">
      <section class="card glow-card" style="margin-top:0">
        <h2>🔑 Kunci Webhook Peribadi Anda</h2>
        <p class="small muted" style="margin-top:0">Sambungkan notifikasi bank anda (MAE, Maybank2u, CIMB OCTO, TnG eWallet, GXBank) terus ke WangKu secara masa nyata tanpa beri kata laluan bank kepada sesiapa.</p>
        ${D.sync.token
          ? `<div class="info-box tiny">URL Web App: <b>${esc(D.sync.url)}</b><br>Kunci Rahsia: <b>${esc(D.sync.webhookKey || 'Belum diambil')}</b></div>
             <div class="row wrap" style="gap:8px"><button class="btn sm primary" data-act="fetchWebhookKey">🔑 Ambil Kunci</button><button class="btn sm" data-act="rotateWebhookKey">🔄 Putar Kunci Baharu</button><button class="btn sm" data-act="copyWebhookPayload">📋 Salin JSON</button></div>`
          : `<div class="info-box">Untuk aktifkan Webhook automatik 24/7, sambungkan Google Sheet peribadi anda dahulu (percuma, 5 minit).<br><button class="btn sm primary" style="margin-top:8px" data-nav="sync">Sambung Google Sheet →</button></div>`}
        <div class="info-box tiny" style="margin-top:10px;margin-bottom:0">🛡️ <b>Sekuriti PDPA & Anti-OTP:</b> Sebarang mesej yang mengandungi TAC, OTP, PAC, CVV atau kata laluan disekat serta-merta. Had kadar webhook: 30 permintaan / 10 minit.</div>
        <div style="margin-top:12px"><div class="tiny muted" style="margin-bottom:4px">Format JSON HTTP POST (Content-Type: application/json):</div><div class="code-box">${esc(samplePayload)}</div></div>
      </section>

      <div>
        <section class="card" style="margin-top:0">
          <h2>🤖 Android (MacroDroid — Percuma & Masa Nyata)</h2>
          <ol class="small" style="padding-left:18px;margin:0">
            <li>Pasang <b>MacroDroid</b> dari Play Store dan bina Macro baharu.</li>
            <li><b>Trigger:</b> Device Events → <i>Notification → Notification Received</i> → pilih app <b>MAE, Maybank2u, CIMB OCTO, Touch 'n Go eWallet, GXBank</b>.</li>
            <li><b>Action:</b> Web Interactions → <i>HTTP Request (POST)</i> → URL: <code>${esc(url)}</code> → Content-Type: <code>application/json</code> → tampal JSON Payload di sebelah.</li>
          </ol>
        </section>

        <section class="card">
          <h2>🍎 iPhone (Apple Shortcuts)</h2>
          <ol class="small" style="padding-left:18px;margin:0">
            <li>Buka app <b>Shortcuts → Automation → + → Create Personal Automation</b>.</li>
            <li>Pilih pencetus <b>Transaction (Apple Pay)</b> atau <b>Message (SMS dari bank)</b> → tetapkan <i>Run Immediately</i>.</li>
            <li>Tambah tindakan <b>Get Contents of URL</b> → Method: <b>POST</b> → Body: <b>JSON</b> dengan medan <code>action: "ingest"</code>, <code>key</code>, <code>source</code>, dan <code>text</code>.</li>
          </ol>
        </section>

        <section class="card">
          <h2>📧 Auto-Baca Gmail (Android, iPhone & PC)</h2>
          <ol class="small" style="padding-left:18px;margin:0">
            <li>Dalam Gmail, cipta penapis (Filter) bagi e-mel resit bank (Maybank/CIMB/TnG/GXBank) dan kenakan label <b><code>WangKu-Bank</code></b>.</li>
            <li>Buka Apps Script Google Sheet anda → menu <b>Triggers (⏰) → Add Trigger</b>.</li>
            <li>Pilih fungsi <b><code>scanBankEmails</code></b> → Event source: <b>Time-driven → Minutes timer → Every 10 minutes</b>. Siap!</li>
          </ol>
        </section>
      </div>
    </div>`;
  }

  return `${head('Automasi Bank', 'Notifikasi masa nyata, auto-baca Gmail & import CSV', topTools())}${subtabs}${body}`;
};
AFTER.auto = () => {
  if (ui.autoTab === 'inbox') {
    const f = $('#pasteBankF');
    if (f) f.onsubmit = async e => {
      e.preventDefault();
      const raw = $('#pasteBankTxt').value.trim();
      if (!raw) return toast('Tampal teks notifikasi bank dahulu', 'warn');
      if (A.isSensitiveMessage(raw) && !A.parseBankBulk(D, raw, 'Tampal Manual').length) {
        return toast('🛡️ Mesej sensitif (OTP/TAC/CVV) disekat demi keselamatan!', 'warn');
      }
      const items = A.parseBankBulk(D, raw, 'Tampal Manual');
      if (!items.length) return toast('Tiada jumlah RM dapat dikesan dalam teks tersebut', 'bad');
      let added = 0, dup = 0;
      D.inbox ||= [];
      for (const it of items) {
        if (A.isDuplicateTx(D, it)) { dup++; continue; }
        D.inbox.unshift(it); added++;
      }
      $('#pasteBankTxt').value = '';
      await commit(added ? `⚡ ${added} transaksi diekstrak ke Peti Masuk${dup ? ` (${dup} pendua ditapis)` : ''}` : 'Semua item ialah pendua sedia ada');
    };
    $$('.inb-acc').forEach(sel => sel.onchange = () => {
      const it = (D.inbox || []).find(x => x.id === sel.dataset.id);
      if (it) { it.accountId = sel.value; V.save(D); }
    });
    $$('.inb-cat').forEach(sel => sel.onchange = () => {
      const it = (D.inbox || []).find(x => x.id === sel.dataset.id);
      if (it) { it.categoryId = sel.value; V.save(D); }
    });
  }
  if (ui.autoTab === 'csv') {
    const fi = $('#csvFileIn');
    if (fi) fi.onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      const text = await file.text();
      const accId = $('#csvAcc').value;
      const items = A.parseBankCSV(D, text, accId);
      if (!items.length) return toast('Tiada rekod transaksi sah ditemui dalam fail CSV ini', 'bad');
      let added = 0, dup = 0;
      D.inbox ||= [];
      for (const it of items) {
        if (A.isDuplicateTx(D, it)) { dup++; continue; }
        D.inbox.unshift(it); added++;
      }
      ui.autoTab = 'inbox';
      await commit(`📄 ${added} transaksi diimport ke Peti Masuk${dup ? ` (${dup} pendua dilangkau)` : ''}`);
    };
  }
};

// ======================================================================= LAGI / TETAPAN
VIEWS.more = () => {
  const curT = document.documentElement.getAttribute('data-theme') || 'aurora';
  const simple = D.settings.mode === 'simple';
  const large = !!D.settings.largeText;
  const inboxN = (D.inbox || []).length;
  const items = [
    ['auto', '⚡', 'Automasi Bank & Peti Masuk', inboxN ? `${inboxN} transaksi menunggu semakan` : 'Sambung notifikasi MAE/CIMB/TnG, Gmail & CSV'],
    ['accounts', '🏦', 'Akaun & Baki', 'Multi-wallet, semak baki sebenar'],
    ['recurring', '🔄', 'Transaksi Berulang & Bil', 'Gaji, sewa, ansuran, langganan (suap Radar Bil)'],
    ['categories', '🏷️', 'Kategori', 'Kumpulan 50/30/20 & ikon'],
    ['export', '📤', 'Laporan & Sandaran', 'CSV/Excel, PDF (LHDN), backup'],
    ['backup', '☁️', 'Backup & Pulih', D.gbackup?.key ? 'Google Drive · ' + (D.gbackup.lastAt ? ago(D.gbackup.lastAt) : 'belum') : 'Lindungi data jika telefon hilang'],
    ['security', '🔒', 'Keselamatan', 'Kata laluan, PIN, kunci automatik'],
  ];
  return `${head('Tetapan & Lagi', 'Tema futuristik, kemudahan paparan, automasi & keselamatan', topTools())}
  <div class="grid-2">
    <section class="card" style="margin-top:0">
      <h2>🎨 Tema Latar Belakang Futuristik</h2>
      <div class="theme-grid">
        ${THEMES.map(t => `<button class="theme-opt ${curT === t.id ? 'on' : ''}" data-act="setTheme" data-v="${t.id}"><div class="theme-swatch" style="background:${t.swatch}"></div>${t.name}</button>`).join('')}
      </div>
    </section>
    <section class="card" style="margin-top:0">
      <h2>🎛️ Kemudahan & Aksesibiliti</h2>
      <div class="stack">
        <label class="f" style="margin-bottom:4px"><span>Nama panggilan (papar pada "Hello, ...")</span><input class="input" id="moreNick" value="${esc(D.settings.name)}" placeholder="cth: Qhair"></label>
        <div class="row between"><div><b>Mod Paparan</b><div class="tiny muted">${simple ? 'Mod Ringkas — tenang & mudah untuk semua' : 'Mod Pro — kokpit lengkap, DSR & kalkulator'}</div></div><button class="btn sm primary" data-act="toggleMode">${simple ? 'Tukar ke Pro' : 'Tukar ke Ringkas'}</button></div>
        <div class="row between"><div><b>Saiz Teks Mesra Mata</b><div class="tiny muted">${large ? 'Teks Besar diaktifkan' : 'Saiz standard'}</div></div><button class="btn sm" data-act="toggleLargeText">${large ? 'A- Normal' : 'A+ Besar'}</button></div>
        <button class="btn sm block" data-act="openWizard">🪄 Jalankan Semula Wizard Mula 30 Saat</button>
      </div>
    </section>
  </div>
  <section class="card menu"><div class="list">${items.map(([v, i, t, s]) => `<button class="item" data-nav="${v}"><div class="ico">${i}</div><div class="grow"><div class="t1">${t}</div><div class="t2">${s}</div></div><span class="chev">${icon('right', 18)}</span></button>`).join('')}
    <a class="item" href="muat-turun.html" target="_blank" style="text-decoration:none;color:inherit"><div class="ico">📲</div><div class="grow"><div class="t1">Halaman Muat Turun &amp; Kongsi App</div><div class="t2">Pautan awam muat turun Android (.apk) &amp; iPhone untuk rakan</div></div><span class="chev">${icon('right', 18)}</span></a>
  </div></section>
  <div class="two" style="margin-top:16px">
    <button class="btn accent" data-act="loadDemo">✨ Muat Data Demo</button>
    <button class="btn" data-act="lockNow">🔒 ${lockable ? 'Kunci sekarang' : 'Tetapkan PIN'}</button>
  </div>
  ${deferredInstall ? `<button class="btn block primary" style="margin-top:12px" data-act="install">📲 Pasang app di peranti ini</button>` : ''}
  <p class="tiny muted" style="text-align:center;margin-top:18px">${APP_NAME} v2.3 Futuristik · AES-256 dalam peranti · <a href="privasi.html" target="_blank">Privasi & Terma</a></p>`;
};
AFTER.more = () => {
  const n = $('#moreNick');
  if (n) n.onchange = async e => { D.settings.name = e.target.value.trim(); await commit('Nama panggilan disimpan ✓'); };
};

VIEWS.accounts = () => {
  const bal = M.accountBalances(D);
  const total = D.accounts.filter(a => !a.archived).reduce((s, a) => s + (bal[a.id] || 0), 0);
  return `${subHead('Akaun & Baki', `<button class="btn sm primary" data-act="editAcc">+ Akaun</button>`)}
  <section class="card" style="margin-top:0"><div class="muted small">Jumlah semua akaun</div><div class="num secret" style="font-size:28px;font-weight:700">${M.rm(total)}</div>
  <p class="tiny muted" style="margin:6px 0 0">Tekan “Semak” dan masukkan baki sebenar dari app bank / e-dompet. Jika berbeza, ${APP_NAME} boleh buat pelarasan automatik.</p></section>
  ${Object.entries(M.ACC_TYPES).map(([t, label]) => {
    const accs = D.accounts.filter(a => a.type === t && !a.archived);
    if (!accs.length) return '';
    return `<section class="card"><h2>${label}</h2><div class="list">${accs.map(a => `
      <div class="item"><div class="ico" style="background:${esc(a.color)}24;color:${esc(a.color)};border-color:${esc(a.color)}55;font-weight:800">${esc(a.name.slice(0, 2).toUpperCase())}</div>
      <button class="grow" style="text-align:left" data-act="editAcc" data-id="${a.id}"><div class="t1">${esc(a.name)}</div><div class="t2">Pembukaan ${M.rm(a.opening)}</div></button>
      <div class="amt num secret ${bal[a.id] < 0 ? 'neg' : ''}">${M.rm(bal[a.id])}</div>
      <button class="btn sm" data-act="reconcile" data-id="${a.id}">Semak</button></div>`).join('')}</div></section>`;
  }).join('')}
  ${D.accounts.some(a => a.archived) ? `<p class="small muted">Diarkib: ${D.accounts.filter(a => a.archived).map(a => `<a href="#" data-act="editAcc" data-id="${a.id}">${esc(a.name)}</a>`).join(', ')}</p>` : ''}`;
};

VIEWS.recurring = () => {
  const idx = M.indexes(D);
  return `${subHead('Transaksi Berulang', `<button class="btn sm primary" data-act="editRec">+ Tambah</button>`)}
  <div class="info-box">Transaksi berulang dijana automatik pada hari yang ditetapkan setiap bulan apabila app dibuka.</div>
  <section class="card">${D.recurring.length ? `<div class="list">${D.recurring.map(r => `
    <button class="item" data-act="editRec" data-id="${r.id}"><div class="ico">${idx.cat[r.categoryId]?.icon || (r.type === 'transfer' ? '🔁' : '🔄')}</div>
    <div class="grow"><div class="t1">${esc(r.name)} ${r.active ? '' : '<span class="badge mute">Henti</span>'}</div><div class="t2">Setiap ${r.day} hb · ${esc(idx.acc[r.accountId]?.name || '')}${r.lastRun ? ' · terakhir ' + M.monthLabel(r.lastRun) : ''}</div></div>
    <div class="amt num secret ${r.type === 'income' ? 'pos' : ''}">${r.type === 'income' ? '+' : '-'}${M.rm(r.amount)}</div></button>`).join('')}</div>`
    : '<div class="empty"><div class="big">🔄</div>Belum ada. Cth: Gaji (25 hb), Sewa (1 hb), Ansuran Kereta (5 hb).</div>'}</section>`;
};

VIEWS.categories = () => {
  const groups = [['income', 'Pendapatan'], ['needs', 'Keperluan (50%)'], ['wants', 'Kehendak (30%)'], ['savings', 'Simpanan & Hutang (20%)']];
  return `${subHead('Kategori', `<button class="btn sm primary" data-act="editCat">+ Kategori</button>`)}
  ${groups.map(([g, l]) => `<section class="card"><h2>${l}</h2><div class="list">${D.categories.filter(c => c.group === g && !c.system).map(c => `
    <button class="item" data-act="editCat" data-id="${c.id}"><div class="ico">${esc(c.icon)}</div><div class="grow"><div class="t1">${esc(c.name)} ${c.archived ? '<span class="badge mute">Diarkib</span>' : ''}</div><div class="t2">${c.type === 'saving' ? 'Simpanan/Pelaburan' : c.type === 'income' ? 'Pendapatan' : 'Perbelanjaan'}${c.invest ? ' · dikira pelaburan' : ''}</div></div>${c.budget ? `<div class="amt num small secret">${M.rm(c.budget, 0)}</div>` : ''}</button>`).join('')}</div></section>`).join('')}`;
};

VIEWS.export = () => `${subHead('Laporan & Sandaran')}
  <section class="card" style="margin-top:0"><h2>📊 Eksport CSV (Excel / Google Sheets)</h2>
    <div class="two"><button class="btn" data-act="csv" data-p="month">Bulan ${M.monthLabel(ui.month)}</button><button class="btn" data-act="csv" data-p="year">Tahun ${ui.month.slice(0, 4)}</button></div>
    <button class="btn block" style="margin-top:10px" data-act="csv" data-p="all">Semua transaksi</button></section>
  <section class="card"><h2>🧾 Laporan PDF (LHDN)</h2><p class="small muted" style="margin-top:0">Ringkasan pendapatan, perbelanjaan ikut kategori, simpanan, hutang & nilai bersih. Pilih “Simpan sebagai PDF”.</p>
    <div class="two"><button class="btn" data-act="report" data-p="month">Bulanan</button><button class="btn" data-act="report" data-p="year">Tahunan ${ui.month.slice(0, 4)}</button></div></section>
  <section class="card"><h2>🔐 Sandaran Fail (Disyorkan: Disulitkan AES-256)</h2><p class="small muted" style="margin-top:0">Fail <code>.wkbackup</code> disulitkan dengan kata laluan anda (AES-256-GCM + PBKDF2 310k) supaya selamat disimpan di mana-mana.</p>
    <div class="stack">
      <button class="btn primary block" data-act="backupEnc">🔐 Muat turun sandaran disulitkan (.wkbackup)</button>
      <div class="two"><button class="btn" data-act="backup">JSON Biasa</button><label class="btn" style="cursor:pointer">Pulihkan (.wkbackup/.json)…<input type="file" accept=".wkbackup,.json,application/json" id="restoreFile" hidden></label></div>
    </div></section>`;
AFTER.export = () => { $('#restoreFile').onchange = restoreBackup; };

VIEWS.backup = () => {
  const gb = D.gbackup;
  return `${subHead('Backup & Pulih')}
  <div class="info-box">Data WangKu disimpan & disulitkan dalam peranti ini sahaja. Hidupkan backup supaya data tidak hilang jika telefon ditukar.</div>
  <section class="card"><h2>☁️ Backup Google Drive ${gb?.key ? '<span class="badge ok">Aktif</span>' : ''}</h2>
    ${!G.configured() ? '<p class="small muted" style="margin:0">Akan datang. Buat sementara, guna fail sandaran atau Google Sheet sendiri di bawah.</p>'
    : gb?.key ? `<p class="small" style="margin-top:0">Akaun: <b>${esc(gb.email || '-')}</b><br>Backup terakhir: <b>${gb.lastAt ? new Date(gb.lastAt).toLocaleString('ms-MY') : 'belum'}</b></p>
      <div class="two"><button class="btn primary" data-act="gBackup">Backup sekarang</button><button class="btn danger" data-act="gOff">Matikan</button></div>`
    : `<p class="small muted" style="margin-top:0">Satu tekan dengan akaun Google anda. Disulitkan sebelum dihantar ke folder aplikasi Google Drive anda.</p>
      <button class="btn block primary" data-act="gOn">🔐 Hidupkan backup dengan Google</button>`}
  </section>
  <section class="card"><h2>🔐 Fail sandaran disulitkan</h2>
    <div class="stack">
      <button class="btn primary block" data-act="backupEnc">🔐 Muat turun sandaran disulitkan (.wkbackup)</button>
      <div class="two"><button class="btn" data-act="backup">JSON Biasa</button><label class="btn" style="cursor:pointer">Pulihkan…<input type="file" accept=".wkbackup,.json,application/json" id="restoreFile2" hidden></label></div>
    </div></section>
  <section class="card"><h2>⚙️ Lanjutan</h2><button class="item" data-nav="sync" style="padding:6px 0"><div class="ico">📗</div><div class="grow"><div class="t1">Google Sheet sendiri</div><div class="t2">${D.sync.url ? 'Disambung · ' + esc(D.sync.email) : 'Segerak terus ke Google Sheet peribadi anda'}</div></div><span class="chev">${icon('right', 18)}</span></button></section>`;
};
AFTER.backup = () => { $('#restoreFile2').onchange = restoreBackup; };

VIEWS.sync = () => `${subHead('Google Sheet')}
  <section class="card" style="margin-top:0">
    <div class="row between"><b>Status</b>${syncChip()}</div>
    <p class="small muted">${D.sync.url ? 'Data anda disalin ke Google Sheet milik anda sendiri.' : '<b>Pilihan sahaja.</b> Sambung Google Sheet jika mahu salinan data di awan atau guna di beberapa peranti.'}</p>
    <form id="syncForm">
      <label class="f"><span>URL Web App (Apps Script)</span><input class="input" name="url" value="${esc(D.sync.url)}" placeholder="https://script.google.com/macros/s/…/exec" inputmode="url" autocomplete="off"></label>
      <label class="f"><span>E-mel</span><input class="input" value="${esc(D.sync.email || D.settings.email)}" disabled></label>
      <div class="two"><button class="btn" type="button" data-act="testUrl">Uji sambungan</button><button class="btn primary">${D.sync.token ? 'Simpan URL' : 'Sambung'}</button></div>
    </form>
  </section>
  ${D.sync.token ? `<section class="card"><h2>Tindakan</h2>
    <div class="stack"><button class="btn block primary" data-act="syncNow">⬆️ Segerak sekarang</button>
    <button class="btn block" data-act="pullNow">⬇️ Ambil data terkini dari Sheet</button>
    ${D.sync.sheetUrl ? `<a class="btn block" href="${esc(D.sync.sheetUrl)}" target="_blank" rel="noopener">📗 Buka Google Sheet</a>` : ''}
    <button class="btn block danger" data-act="unlinkSheet">Putuskan sambungan</button></div>
    <p class="tiny muted">Terakhir disegerak: ${D.sync.lastSync ? new Date(D.sync.lastSync).toLocaleString('ms-MY') : 'belum'}</p></section>` : ''}
  <section class="card"><h2>Cara sediakan (5 minit)</h2>
    <ol class="small" style="padding-left:18px;margin:0">
      <li>Buat Google Sheet baharu di <a href="https://sheets.new" target="_blank" rel="noopener">sheets.new</a>.</li>
      <li>Menu <b>Extensions → Apps Script</b>, tampal kod ini: <button class="btn sm primary" type="button" data-act="copyCode">📋 Salin kod</button></li>
      <li><b>Deploy → New deployment → Web app</b> (Execute as: <b>Me</b>, Access: <b>Anyone</b>).</li>
      <li>Salin URL berakhir <code>/exec</code> dan tampal di atas.</li>
    </ol>
    <p class="tiny muted">Panduan penuh: <a href="panduan.html" target="_blank">panduan.html</a></p></section>`;
AFTER.sync = () => {
  $('#syncForm').onsubmit = async e => {
    e.preventDefault();
    const url = formData(e.target).url.trim();
    const bad = checkUrl(url); if (bad) return toast(bad, 'bad');
    if (D.sync.token && url === D.sync.url) return toast('Tiada perubahan');
    if (D.sync.token) { D.sync.url = url; await V.save(D); toast('URL dikemas kini'); return syncNow(); }
    connectSheetFlow(url);
  };
};

VIEWS.security = () => `${subHead('Keselamatan')}
  <section class="card glow-card" style="margin-top:0"><h2>🛡️ Status Keselamatan WangKu 2.2</h2>
    <div class="sec-check"><span>Penyulitan storan peranti (AES-256-GCM)</span><span class="badge ok">Aktif ✓</span></div>
    <div class="sec-check"><span>Penapis Anti-OTP / Anti-TAC Bank</span><span class="badge ok">Aktif ✓</span></div>
    <div class="sec-check"><span>Kunci PIN 6 digit (PBKDF2 310k)</span><span class="badge ${lockable ? 'ok' : 'warn'}">${lockable ? 'Aktif ✓' : 'Disyorkan'}</span></div>
    <div class="sec-check"><span>Tirai Privasi Automatik (kabur bila tukar app)</span><span class="badge ${D.settings.privacyShield ? 'ok' : 'mute'}">${D.settings.privacyShield ? 'Aktif ✓' : 'Mati'}</span></div>
    <div class="sec-check" id="bioStatusRow"><span>Buka Kunci Biometrik (Cap Jari / Face ID)</span><span class="badge mute">Menyemak…</span></div>
  </section>
  <section class="card"><h2>PIN pantas</h2><p class="tiny muted" style="margin-top:0">Wajib ditetapkan dahulu jika ingin aktifkan Biometrik & kunci automatik.</p><div id="pinState"></div></section>
  <section class="card"><h2>👆 Buka Kunci Biometrik (Cap Jari / Face ID)</h2><p class="tiny muted" style="margin-top:0">Gunakan pengesah biometrik peranti anda (WebAuthn / Android Biometric / Face ID) untuk buka peti besi data dengan pantas.</p><div id="bioState"></div></section>
  <section class="card"><h2>🙈 Tirai Privasi & Kunci Automatik</h2>
    <label class="check"><input type="checkbox" id="shieldChk" ${D.settings.privacyShield ? 'checked' : ''}> Kaburkan skrin secara automatik bila tukar tab / aplikasi</label>
    <label class="f" style="margin-bottom:0"><span>Kunci automatik selepas tidak aktif</span><select class="input" id="autoLock">${opt([[1, '1 minit'], [3, '3 minit'], [5, '5 minit'], [15, '15 minit'], [60, '1 jam']], D.settings.autoLockMin)}</select></label></section>
  <section class="card"><h2>Amaran bajet</h2>
    <label class="f"><span>Beri amaran apabila kategori mencapai</span><select class="input" id="alertPct">${opt([[70, '70%'], [80, '80%'], [90, '90%']], D.settings.alertPct)}</select></label>
    <button class="btn block" data-act="notifPerm">🔔 ${'Notification' in window && Notification.permission === 'granted' ? 'Notifikasi diaktifkan' : 'Aktifkan notifikasi telefon'}</button></section>
  <section class="card"><h2>Profil</h2><label class="f"><span>Nama panggilan</span><input class="input" id="nick" value="${esc(D.settings.name)}"></label></section>
  <section class="card" id="pwCard"><h2>Tukar kata laluan</h2>
    <form id="pwForm"><label class="f"><span>Kata laluan semasa</span><input class="input" type="password" name="old" autocomplete="current-password" required></label>
    <label class="f"><span>Kata laluan baharu (min 8 aksara)</span><input class="input" type="password" name="pw" minlength="8" autocomplete="new-password" required></label>
    <label class="f"><span>Sahkan kata laluan baharu</span><input class="input" type="password" name="pw2" autocomplete="new-password" required></label>
    <button class="btn block primary">Tukar kata laluan</button></form></section>
  <section class="card"><h2>Zon bahaya</h2><button class="btn block danger" data-act="wipe">Padam semua data dari peranti ini</button></section>`;
AFTER.security = async () => {
  const has = await V.hasPin();
  const canBio = await V.canBiometric();
  const hasBio = await V.hasBiometric();
  $('#pinState').innerHTML = has
    ? `<div class="two"><button class="btn" data-act="setPin">Tukar PIN</button><button class="btn danger" data-act="removePin">Buang PIN</button></div>`
    : `<button class="btn block primary" data-act="setPin">Tetapkan PIN 6 Digit</button>`;
  const bioRow = $('#bioStatusRow');
  if (bioRow) bioRow.innerHTML = `<span>Buka Kunci Biometrik (Cap Jari / Face ID)</span><span class="badge ${hasBio ? 'ok' : 'mute'}">${hasBio ? 'Aktif ✓' : canBio ? 'Sedia' : 'Tidak disokong'}</span>`;
  $('#bioState').innerHTML = !canBio
    ? '<p class="small muted" style="margin:0">Pelayar atau peranti ini tidak melaporkan pengesah biometrik terbina. Gunakan PIN 6 digit di atas.</p>'
    : !has
      ? '<p class="small muted" style="margin:0">Tetapkan <b>PIN 6 Digit</b> di atas terlebih dahulu sebagai sandaran sebelum mengaktifkan Biometrik.</p>'
      : hasBio
        ? '<button class="btn block danger" data-act="disableBio">Matikan Biometrik</button>'
        : '<button class="btn block primary" data-act="enableBio">👆 Aktifkan Cap Jari / Face ID</button>';
  $('#shieldChk').onchange = async e => { D.settings.privacyShield = e.target.checked; await commit(D.settings.privacyShield ? '🙈 Tirai Privasi diaktifkan' : 'Tirai Privasi dimatikan'); };
  $('#autoLock').onchange = async e => { D.settings.autoLockMin = +e.target.value; await commit('Disimpan'); };
  $('#alertPct').onchange = async e => { D.settings.alertPct = +e.target.value; await commit('Disimpan'); };
  $('#nick').onchange = async e => { D.settings.name = e.target.value.trim(); await commit('Disimpan'); };
  $('#pwForm').onsubmit = changePasswordFlow;
  if (!(await V.hasPassword())) $('#pwCard').innerHTML = '<h2>Kata laluan</h2><p class="small muted" style="margin:0">Kata laluan diperlukan hanya jika anda sambungkan Google Sheet.</p>';
};

// ======================================================================= BORANG TRANSAKSI (+ KOS MASA KERJA)
function txForm(t = {}, preset = {}) {
  const isNew = !t.id;
  const x = { type: 'expense', date: M.todayISO(), amount: '', categoryId: '', accountId: D.accounts.find(a => !a.archived)?.id || '', toAccountId: '', note: '', goalId: '', debtId: '', ...t, ...preset };
  if (x.type === 'adjust') return reconcile(D.accounts.find(a => a.id === x.accountId), t);
  const accOpts = D.accounts.filter(a => !a.archived || a.id === x.accountId || a.id === x.toAccountId).map(a => [a.id, a.name]);
  const body = `
  <form id="txF" autocomplete="off">
    ${isNew ? `<div class="quick"><span>⚡</span><input id="qIn" placeholder="Taip atau sebut: Makan RM15 TnG" aria-label="Input pantas"><button type="button" class="mic-btn" id="qMic" style="width:32px;height:32px;font-size:14px" title="Input Suara">🎙️</button><button type="button" class="btn sm primary" id="qGo">Isi</button></div>` : ''}
    <div class="seg" id="tSeg">${[['expense', 'Belanja'], ['income', 'Pendapatan'], ['saving', 'Simpanan'], ['transfer', 'Pindahan']].map(([v, l]) => `<button type="button" data-v="${v}" class="${x.type === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <input type="hidden" name="type" value="${x.type}">
    <label class="f amount-wrap"><span class="cur">RM</span><input class="input amount num" name="amount" inputmode="decimal" placeholder="0.00" value="${x.amount ? M.r2(x.amount) : ''}" required></label>
    <div id="lifeHint" class="life-cost hidden"></div>
    <div class="two"><label class="f"><span>Tarikh</span><input class="input" type="date" name="date" value="${x.date}" required></label>
    <label class="f" data-show="expense income saving"><span>Kategori</span><select class="input" name="categoryId" id="catSel"></select></label></div>
    <div class="two"><label class="f"><span id="accLbl">Akaun / Kaedah bayaran</span><select class="input" name="accountId" required>${opt(accOpts, x.accountId)}</select></label>
    <label class="f" data-show="transfer saving"><span>Ke akaun <span class="muted" data-show="saving">(pilihan)</span></span><select class="input" name="toAccountId">${opt(accOpts, x.toAccountId, '—')}</select></label></div>
    ${D.goals.length ? `<label class="f" data-show="saving"><span>Masuk ke matlamat</span><select class="input" name="goalId">${opt(D.goals.map(g => [g.id, (g.icon || '🎯') + ' ' + g.name]), x.goalId, '— Tiada —')}</select></label>` : ''}
    ${D.debts.length ? `<label class="f" data-show="expense"><span>Bayaran untuk hutang</span><select class="input" name="debtId">${opt(D.debts.map(d => [d.id, d.name]), x.debtId, '— Bukan bayaran hutang —')}</select></label>` : ''}
    <label class="f"><span>Catatan</span><input class="input" name="note" value="${esc(x.note)}" placeholder="cth: Makan tengah hari" maxlength="120"></label>
    <div class="row between" style="margin-bottom:12px">
      <label class="btn sm" style="cursor:pointer">📷 ${t.hasReceipt ? 'Tukar resit' : 'Lampir resit'}<input type="file" accept="image/*" capture="environment" id="rcpt" hidden></label>
      <span id="rcptPrev" class="row"></span>
    </div>
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="txDel">Padam</button>'}<button class="btn primary">${isNew ? 'Simpan' : 'Kemas kini'}</button></div>
  </form>`;
  sheet(isNew ? 'Transaksi baharu' : 'Edit transaksi', body, async s => {
    const f = $('#txF', s);
    let receiptBlob = null;
    const updLife = () => {
      const box = $('#lifeHint', s);
      const amt = num(f.amount.value);
      if (f.type.value !== 'expense' || amt <= 0) { box.classList.add('hidden'); return; }
      const wc = S.workHoursCost(D, amt, ui.month);
      box.classList.remove('hidden');
      box.innerHTML = wc.hours
        ? `⏳ Bersamaan <b>${wc.hours.toFixed(1)} jam kerja</b> anda · jika dilabur 10 thn (5.5%) ≈ <b>${M.rm(wc.future10y, 0)}</b>`
        : `📈 Jika jumlah ini dilabur 10 thn (ASB 5.5%), ia berkembang menjadi <b>${M.rm(wc.future10y, 0)}</b>`;
    };
    const setType = type => {
      f.type.value = type;
      $$('#tSeg button', s).forEach(b => b.classList.toggle('on', b.dataset.v === type));
      $$('[data-show]', s).forEach(el => el.classList.toggle('hidden', !el.dataset.show.split(' ').includes(type)));
      const want = type === 'saving' ? 'saving' : type;
      const cats = D.categories.filter(c => c.type === want && !c.system && (!c.archived || c.id === x.categoryId));
      const cur = f.categoryId.value || x.categoryId;
      $('#catSel', s).innerHTML = opt(cats.map(c => [c.id, c.icon + ' ' + c.name]), cats.some(c => c.id === cur) ? cur : '', 'Pilih kategori');
      $('#accLbl', s).textContent = type === 'transfer' || type === 'saving' ? 'Dari akaun' : type === 'income' ? 'Masuk ke akaun' : 'Akaun / Kaedah bayaran';
      updLife();
    };
    setType(x.type);
    f.amount.oninput = updLife;
    $('#tSeg', s).onclick = e => { const b = e.target.closest('button'); if (b) setType(b.dataset.v); };
    if (t.hasReceipt) {
      V.loadReceipt(t.id).then(b => { if (b) $('#rcptPrev', s).innerHTML = `<a href="${URL.createObjectURL(b)}" target="_blank"><img class="receipt-thumb" src="${URL.createObjectURL(b)}" alt="Resit"></a>`; });
    }
    $('#rcpt', s).onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      receiptBlob = await compressImage(file);
      $('#rcptPrev', s).innerHTML = `<img class="receipt-thumb" src="${URL.createObjectURL(receiptBlob)}" alt="Resit">`;
    };
    if (isNew) {
      const q = $('#qIn', s);
      const apply = () => {
        const p = M.parseQuick(D, q.value);
        setType(p.type);
        if (p.amount) f.amount.value = p.amount.toFixed(2);
        if (p.categoryId) f.categoryId.value = p.categoryId;
        if (p.accountId) f.accountId.value = p.accountId;
        if (p.toAccountId) f.toAccountId.value = p.toAccountId;
        if (p.note) f.note.value = p.note;
        updLife();
      };
      $('#qGo', s).onclick = apply;
      const qMic = $('#qMic', s);
      if (qMic) qMic.onclick = () => startVoice(txt => { q.value = txt; apply(); }, qMic);
      q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); apply(); if (f.amount.value && (f.categoryId.value || f.type.value === 'transfer')) f.requestSubmit(); } };
      if (!preset.type && !preset.goalId && !preset.debtId && !preset.amount) setTimeout(() => q.focus(), 250);
    }
    if (!isNew) $('#txDel', s).onclick = async () => {
      if (!(await confirmBox('Padam transaksi ini?', 'Padam'))) return;
      D.transactions = D.transactions.filter(y => y.id !== t.id);
      if (t.hasReceipt) V.deleteReceipt(t.id);
      closeSheet();
      await commit('Transaksi dipadam');
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const v = formData(f);
      const amount = num(v.amount);
      if (amount <= 0) return toast('Masukkan jumlah yang sah', 'bad');
      if (v.type !== 'transfer' && !v.categoryId) return toast('Pilih kategori', 'bad');
      if (v.type === 'transfer' && (!v.toAccountId || v.toAccountId === v.accountId)) return toast('Pilih akaun destinasi yang berbeza', 'bad');
      const rec = {
        ...(isNew ? { id: M.uid(), createdAt: Date.now() } : t),
        type: v.type, date: v.date, amount, note: v.note.trim(), accountId: v.accountId,
        categoryId: v.type === 'transfer' ? '' : v.categoryId,
        toAccountId: ['transfer', 'saving'].includes(v.type) ? v.toAccountId || '' : '',
        goalId: v.type === 'saving' ? v.goalId || '' : '',
        debtId: v.type === 'expense' ? v.debtId || '' : '',
      };
      const before = rec.type === 'expense' || rec.type === 'saving' ? budgetPct(rec.categoryId, rec.date, isNew ? null : t.id) : null;
      if (receiptBlob) { await V.saveReceipt(rec.id, receiptBlob); rec.hasReceipt = true; }
      if (isNew) D.transactions.push(rec); else D.transactions[D.transactions.findIndex(y => y.id === t.id)] = rec;
      closeSheet();
      await commit(isNew ? 'Transaksi disimpan ✓ (+15 XP)' : 'Dikemas kini ✓');
      if (before !== null) checkBudgetAlert(rec.categoryId, rec.date, before);
    };
  });
}

function impulseForm(presetPrice = '') {
  sheet('🧊 Bekukan Keinginan Impuls', `<form id="impF">
    <p class="small muted" style="margin-top:0">Beri diri anda masa bertenang sebelum membeli. Jika selepas 24 jam anda tak jadi beli, WangKu akan rekodkan ia sebagai kemenangan & tambah +60 XP!</p>
    <label class="f"><span>Nama barang / keinginan</span><input class="input" name="name" placeholder="cth: Kasut larian, Gadget, Baju Shopee" required maxlength="60"></label>
    <div class="two">
      <label class="f amount-wrap"><span class="cur" style="top:63%">RM</span><span>Harga</span><input class="input num" name="price" inputmode="decimal" value="${presetPrice}" required></label>
      <label class="f"><span>Tempoh sejuk</span><select class="input" name="coolHours"><option value="24" selected>24 jam</option><option value="48">48 jam</option><option value="72">72 jam</option></select></label>
    </div>
    <label class="f"><span>Sebab teringin (pilihan)</span><input class="input" name="reason" placeholder="cth: Nampak promosi jualan kilat" maxlength="80"></label>
    <button class="btn block primary">❄️ Bekukan Sekarang</button>
  </form>`, s => {
    $('#impF', s).onsubmit = async e => {
      e.preventDefault();
      const v = formData(e.target);
      const price = num(v.price);
      if (price <= 0) return toast('Masukkan harga sah', 'bad');
      D.impulseVault ||= [];
      D.impulseVault.unshift({ id: M.uid(), name: v.name.trim(), price, coolHours: +v.coolHours || 24, reason: v.reason.trim(), createdAt: Date.now(), status: 'cooling' });
      closeSheet();
      ui.view = 'studio'; ui.studioTab = 'impuls';
      await commit('Item dibekukan selama ' + (+v.coolHours || 24) + ' jam 🧊');
    };
  });
}

function wizardFlow() {
  let step = 1;
  const st = {
    name: D.settings.name || '',
    income: D.settings.monthlyIncome || 3500,
    fam: D.settings.familyStatus || 'bujang',
    mode: D.settings.mode || 'pro',
    autoBudget: true,
    autoGoal: true,
  };
  const renderStep = s => {
    const dots = `<div class="wiz-step"><span class="${step >= 1 ? 'on' : ''}"></span><span class="${step >= 2 ? 'on' : ''}"></span><span class="${step >= 3 ? 'on' : ''}"></span></div>`;
    if (step === 1) {
      s.querySelector('#wizBody').innerHTML = `${dots}
        <p class="small muted" style="margin-top:0"><b>Langkah 1/3 · Profil Asas</b> — WangKu akan jana bajet 50/30/20 & Baki Selamat Harian khas untuk anda.</p>
        <label class="f"><span>Nama panggilan</span><input class="input" id="wName" value="${esc(st.name)}" placeholder="cth: Ikhwan, Aisyah"></label>
        <label class="f amount-wrap"><span class="cur" style="top:63%">RM</span><span>Anggaran Gaji Bersih Bulanan</span><input class="input num" id="wInc" inputmode="decimal" value="${st.income}"></label>
        <label class="f"><span>Status Tanggungan (untuk kiraan Tabung Kecemasan)</span>
          <div class="seg" id="wFamSeg" style="margin-bottom:0"><button type="button" data-v="bujang" class="${st.fam === 'bujang' ? 'on' : ''}">Bujang (3–6 bln)</button><button type="button" data-v="keluarga" class="${st.fam === 'keluarga' ? 'on' : ''}">Berkeluarga (6–9 bln)</button></div>
        </label>
        <div class="actions"><button type="button" class="btn" data-close>Batal</button><button type="button" class="btn primary" id="wNext">Seterusnya →</button></div>`;
      $('#wFamSeg', s).onclick = e => { const b = e.target.closest('button'); if (b) { st.fam = b.dataset.v; $$('#wFamSeg button', s).forEach(x => x.classList.toggle('on', x.dataset.v === st.fam)); } };
      $('#wNext', s).onclick = () => { st.name = $('#wName', s).value.trim(); st.income = num($('#wInc', s).value) || 3500; step = 2; renderStep(s); };
    } else if (step === 2) {
      const needs = Math.round(st.income * 0.5), wants = Math.round(st.income * 0.3), sav = Math.round(st.income * 0.2);
      const emTgt = Math.round(needs * (st.fam === 'keluarga' ? 6 : 3));
      s.querySelector('#wizBody').innerHTML = `${dots}
        <p class="small muted" style="margin-top:0"><b>Langkah 2/3 · Pelan Auto 50/30/20</b> — Berdasarkan gaji bersih <b>${M.rm(st.income, 0)}</b>:</p>
        <div class="two" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px">
          <div class="kpi" style="box-shadow:none;background:var(--surface-2);padding:10px"><div class="k" style="color:var(--needs)">Keperluan</div><div class="num" style="font-weight:700">${M.rm(needs, 0)}</div><div class="tiny muted">50%</div></div>
          <div class="kpi" style="box-shadow:none;background:var(--surface-2);padding:10px"><div class="k" style="color:var(--wants)">Kehendak</div><div class="num" style="font-weight:700">${M.rm(wants, 0)}</div><div class="tiny muted">30%</div></div>
          <div class="kpi" style="box-shadow:none;background:var(--surface-2);padding:10px"><div class="k" style="color:var(--savings)">Simpanan</div><div class="num" style="font-weight:700">${M.rm(sav, 0)}</div><div class="tiny muted">20%</div></div>
        </div>
        <label class="check"><input type="checkbox" id="wAutoB" ${st.autoBudget ? 'checked' : ''}> Auto-tetapkan bajet kategori mengikut gaji saya</label>
        <label class="check"><input type="checkbox" id="wAutoG" ${st.autoGoal ? 'checked' : ''}> Cipta matlamat Tabung Kecemasan (${M.rm(emTgt, 0)})</label>
        <div class="actions"><button type="button" class="btn" id="wPrev">← Kembali</button><button type="button" class="btn primary" id="wNext">Seterusnya →</button></div>`;
      $('#wPrev', s).onclick = () => { step = 1; renderStep(s); };
      $('#wNext', s).onclick = () => { st.autoBudget = $('#wAutoB', s).checked; st.autoGoal = $('#wAutoG', s).checked; step = 3; renderStep(s); };
    } else {
      s.querySelector('#wizBody').innerHTML = `${dots}
        <p class="small muted" style="margin-top:0"><b>Langkah 3/3 · Pilih Gaya Paparan</b> — Anda boleh tukar bila-bila masa.</p>
        <div class="stack" style="margin-bottom:14px">
          <button type="button" class="preset-card" id="wModSimple" style="border-color:${st.mode === 'simple' ? 'var(--primary)' : 'var(--line)'}"><b>🌿 Mod Ringkas (Santai & Tenang)</b><div class="tiny muted" style="margin-top:3px">Fokus Baki, Input Pantas/Suara, Bajet 50/30/20 & Akaun sahaja. Sesuai untuk permulaan atau kegunaan keluarga.</div></button>
          <button type="button" class="preset-card" id="wModPro" style="border-color:${st.mode === 'pro' ? 'var(--primary)' : 'var(--line)'}"><b>⚡ Mod Pro (Kokpit Penuh Futuristik)</b><div class="tiny muted" style="margin-top:3px">Lengkap dengan Peta 6 Peringkat, Meter DSR AKPK, Simulator Snowball/Avalanche, Zakat, Kompaun & Studio Unik.</div></button>
        </div>
        <div class="actions"><button type="button" class="btn" id="wPrev">← Kembali</button><button type="button" class="btn primary" id="wDone">✨ Siapkan Kokpit Saya</button></div>`;
      $('#wModSimple', s).onclick = () => { st.mode = 'simple'; renderStep(s); };
      $('#wModPro', s).onclick = () => { st.mode = 'pro'; renderStep(s); };
      $('#wPrev', s).onclick = () => { step = 2; renderStep(s); };
      $('#wDone', s).onclick = async () => {
        D.settings.name = st.name;
        D.settings.monthlyIncome = st.income;
        D.settings.familyStatus = st.fam;
        D.settings.mode = st.mode;
        if (st.autoBudget && st.income > 0) {
          const ratios = { 'Barang Dapur': 0.12, 'Makan & Minum': 0.12, 'Petrol & Tol': 0.08, 'Bil Elektrik & Air': 0.04, 'Internet & Telefon': 0.03, 'Makan Luar & Kafe': 0.08, 'Membeli-belah': 0.08, 'Hobi & Hiburan': 0.05, 'Langganan (Netflix/Spotify)': 0.03 };
          D.categories.forEach(c => { if (ratios[c.name]) c.budget = Math.round((st.income * ratios[c.name]) / 10) * 10; });
        }
        if (st.autoGoal && !D.goals.some(g => /kecemasan/i.test(g.name))) {
          const mult = st.fam === 'keluarga' ? 6 : 3;
          D.goals.unshift({ id: M.uid(), icon: '🆘', name: `Tabung Kecemasan (${mult} Bln)`, target: Math.round((st.income * 0.5 * mult) / 100) * 100, initial: 0, deadline: M.addMonths(M.curMonth(), 18) + '-01' });
        }
        closeSheet();
        await commit('✨ Kokpit peribadi anda siap digunakan!');
      };
    }
  };
  sheet('🪄 Wizard Mula 30 Saat', '<div id="wizBody"></div>', renderStep);
}

function budgetPct(catId, date, excludeId) {
  const c = D.categories.find(x => x.id === catId);
  if (!c || !c.budget) return null;
  const ym = M.monthOf(date);
  const spent = D.transactions.filter(t => t.categoryId === catId && M.monthOf(t.date) === ym && t.id !== excludeId).reduce((s, t) => s + +t.amount, 0);
  return spent / c.budget;
}
function checkBudgetAlert(catId, date, before) {
  const after = budgetPct(catId, date);
  if (after === null) return;
  const c = D.categories.find(x => x.id === catId);
  const thr = (D.settings.alertPct || 80) / 100;
  let msg = '';
  if (after >= 1 && before < 1) msg = `🔴 ${c.name}: melebihi bajet (${Math.round(after * 100)}%)`;
  else if (after >= thr && before < thr) msg = `🟡 ${c.name}: ${Math.round(after * 100)}% bajet bulan ini telah digunakan`;
  if (!msg) return;
  setTimeout(() => toast(msg, after >= 1 ? 'bad' : 'warn'), 600);
  if ('Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
    navigator.serviceWorker.ready.then(r => r.showNotification('Amaran Bajet', { body: msg, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'budget-' + catId })).catch(() => {});
  }
}

async function compressImage(file, max = 1000) {
  const img = await createImageBitmap(file);
  const sc = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.72));
}

// ======================================================================= borang lain
function reconcile(a, existing) {
  if (!a) return;
  const bal = M.accountBalances(D);
  const cur = bal[a.id] || 0;
  sheet(`Semak baki · ${esc(a.name)}`, `
    <div class="info-box">Baki dalam ${APP_NAME}: <b class="num">${M.rm(cur)}</b><br><span class="tiny">Masukkan baki sebenar daripada app bank/e-dompet anda.</span></div>
    <form id="rcF"><label class="f amount-wrap"><span class="cur">RM</span><input class="input amount num" name="actual" inputmode="decimal" placeholder="${M.r2(cur).toFixed(2)}" required></label>
    <div id="rcDiff" class="small" style="margin-bottom:12px"></div>
    <div class="actions">${existing ? '<button type="button" class="btn danger" id="rcDel">Padam pelarasan</button>' : ''}<button class="btn primary">Buat pelarasan</button></div></form>`, s => {
    const f = $('#rcF', s);
    f.actual.oninput = () => {
      const d = num(f.actual.value) - cur;
      $('#rcDiff', s).innerHTML = Math.abs(d) < 0.005 ? '✅ Baki sepadan.' : `Beza: <b class="${d < 0 ? 'neg' : 'pos'} num">${d > 0 ? '+' : ''}${M.rm(d)}</b>`;
    };
    if (existing) $('#rcDel', s).onclick = async () => { D.transactions = D.transactions.filter(t => t.id !== existing.id); closeSheet(); await commit('Pelarasan dipadam'); };
    f.onsubmit = async e => {
      e.preventDefault();
      const d = M.r2(num(f.actual.value) - cur);
      if (Math.abs(d) < 0.005) { closeSheet(); return toast('Baki sudah sepadan ✓'); }
      const sys = D.categories.find(c => c.system);
      D.transactions.push({ id: M.uid(), createdAt: Date.now(), type: 'adjust', date: M.todayISO(), amount: d, accountId: a.id, categoryId: sys?.id || '', note: 'Pelarasan baki', toAccountId: '', goalId: '', debtId: '' });
      closeSheet();
      await commit('Baki diselaraskan ✓');
    };
  });
}

function accForm(a = {}) {
  const isNew = !a.id;
  sheet(isNew ? 'Akaun baharu' : 'Edit akaun', `<form id="aF">
    <label class="f"><span>Nama akaun</span><input class="input" name="name" value="${esc(a.name || '')}" placeholder="cth: Bank Islam, Boost, GXBank" required maxlength="40"></label>
    <div class="two"><label class="f"><span>Jenis</span><select class="input" name="type">${opt(Object.entries(M.ACC_TYPES), a.type || 'bank')}</select></label>
    <label class="f"><span>Warna</span><input class="input" type="color" name="color" value="${esc(a.color || '#00E5A0')}" style="height:48px;padding:4px"></label></div>
    <label class="f"><span>Baki pembukaan (RM)</span><input class="input num" name="opening" inputmode="decimal" value="${a.opening ?? ''}" placeholder="0.00"></label>
    ${isNew ? '' : `<label class="check"><input type="checkbox" name="archived" ${a.archived ? 'checked' : ''}> Arkib akaun ini</label>`}
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="aDel">Padam</button>'}<button class="btn primary">Simpan</button></div></form>`, s => {
    const f = $('#aF', s);
    if (!isNew) $('#aDel', s).onclick = async () => {
      if (D.transactions.some(t => t.accountId === a.id || t.toAccountId === a.id)) return toast('Akaun ada transaksi — arkibkan sahaja', 'bad');
      if (!(await confirmBox(`Padam akaun ${esc(a.name)}?`, 'Padam'))) return;
      D.accounts = D.accounts.filter(x => x.id !== a.id); closeSheet(); await commit('Akaun dipadam');
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const v = formData(f);
      const rec = { ...(isNew ? { id: M.uid() } : a), name: v.name.trim(), type: v.type, color: v.color, opening: num(v.opening), archived: !!v.archived };
      if (isNew) D.accounts.push(rec); else Object.assign(D.accounts.find(x => x.id === a.id), rec);
      closeSheet(); await commit('Akaun disimpan ✓');
    };
  });
}

function catForm(c = {}) {
  const isNew = !c.id;
  sheet(isNew ? 'Kategori baharu' : 'Edit kategori', `<form id="cF">
    <div class="two" style="grid-template-columns:80px 1fr"><label class="f"><span>Ikon</span><input class="input" name="icon" value="${esc(c.icon || '🏷️')}" maxlength="4" style="text-align:center;font-size:22px"></label>
    <label class="f"><span>Nama</span><input class="input" name="name" value="${esc(c.name || '')}" required maxlength="40"></label></div>
    <div class="two"><label class="f"><span>Jenis</span><select class="input" name="type">${opt([['expense', 'Perbelanjaan'], ['income', 'Pendapatan'], ['saving', 'Simpanan/Pelaburan']], c.type || 'expense')}</select></label>
    <label class="f"><span>Kumpulan bajet</span><select class="input" name="group">${opt([['needs', 'Keperluan (50%)'], ['wants', 'Kehendak (30%)'], ['savings', 'Simpanan & Hutang (20%)'], ['income', 'Pendapatan']], c.group || 'needs')}</select></label></div>
    <label class="f"><span>Bajet bulanan (RM)</span><input class="input num" name="budget" inputmode="decimal" value="${c.budget || ''}" placeholder="0 = tiada bajet"></label>
    <label class="check"><input type="checkbox" name="invest" ${c.invest ? 'checked' : ''}> Kira sebagai pelaburan (skor kesihatan)</label>
    ${isNew ? '' : `<label class="check"><input type="checkbox" name="archived" ${c.archived ? 'checked' : ''}> Arkib kategori</label>`}
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="cDel">Padam</button>'}<button class="btn primary">Simpan</button></div></form>`, s => {
    const f = $('#cF', s);
    f.type.onchange = () => { if (f.type.value === 'income') f.group.value = 'income'; else if (f.type.value === 'saving') f.group.value = 'savings'; else if (f.group.value === 'income') f.group.value = 'needs'; };
    if (!isNew) $('#cDel', s).onclick = async () => {
      if (D.transactions.some(t => t.categoryId === c.id)) return toast('Kategori ada transaksi — arkibkan sahaja', 'bad');
      if (!(await confirmBox(`Padam kategori ${esc(c.name)}?`, 'Padam'))) return;
      D.categories = D.categories.filter(x => x.id !== c.id); closeSheet(); await commit('Kategori dipadam');
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const v = formData(f);
      const rec = { ...(isNew ? { id: M.uid() } : c), icon: v.icon || '🏷️', name: v.name.trim(), type: v.type, group: v.type === 'income' ? 'income' : v.group === 'income' ? 'needs' : v.group, budget: num(v.budget), invest: !!v.invest, archived: !!v.archived };
      if (isNew) D.categories.push(rec); else Object.assign(D.categories.find(x => x.id === c.id), rec);
      closeSheet(); await commit('Kategori disimpan ✓');
    };
  });
}

function budgetForm(c) {
  const avg = [1, 2, 3].map(i => M.monthStats(D, M.addMonths(ui.month, -i)).byCat[c.id] || 0);
  const avgV = avg.reduce((a, b) => a + b, 0) / 3;
  sheet(`Bajet · ${c.icon} ${esc(c.name)}`, `<form id="bF">
    <label class="f amount-wrap"><span class="cur">RM</span><input class="input amount num" name="budget" inputmode="decimal" value="${c.budget || ''}" placeholder="0.00"></label>
    <p class="small muted">Purata 3 bulan lepas: <b class="num">${M.rm(avgV)}</b> ${avgV ? `<button type="button" class="btn sm" id="useAvg">Guna purata</button>` : ''}</p>
    <div class="actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary">Simpan bajet</button></div></form>`, s => {
    const f = $('#bF', s);
    const u = $('#useAvg', s); if (u) u.onclick = () => { f.budget.value = Math.ceil(avgV / 10) * 10; };
    f.onsubmit = async e => { e.preventDefault(); D.categories.find(x => x.id === c.id).budget = num(f.budget.value); closeSheet(); await commit('Bajet disimpan ✓'); };
  });
}

function recForm(r = {}) {
  const isNew = !r.id;
  const x = { type: 'expense', day: 1, active: true, startMonth: M.curMonth(), accountId: D.accounts[0]?.id, ...r };
  const accOpts = D.accounts.filter(a => !a.archived).map(a => [a.id, a.name]);
  sheet(isNew ? 'Transaksi berulang' : 'Edit transaksi berulang', `<form id="rF">
    <div class="seg" id="rSeg">${[['expense', 'Belanja'], ['income', 'Pendapatan'], ['saving', 'Simpanan'], ['transfer', 'Pindahan']].map(([v, l]) => `<button type="button" data-v="${v}" class="${x.type === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <input type="hidden" name="type" value="${x.type}">
    <label class="f"><span>Nama</span><input class="input" name="name" value="${esc(x.name || '')}" placeholder="cth: Gaji, Sewa rumah, Spotify" required maxlength="60"></label>
    <div class="two"><label class="f amount-wrap"><span class="cur" style="top:63%">RM</span><span>Jumlah</span><input class="input num" name="amount" inputmode="decimal" value="${x.amount || ''}" required></label>
    <label class="f"><span>Hari setiap bulan</span><input class="input" type="number" name="day" min="1" max="31" value="${x.day}" required></label></div>
    <label class="f" data-show="expense income saving"><span>Kategori</span><select class="input" name="categoryId" id="rCat"></select></label>
    <div class="two"><label class="f"><span>Akaun</span><select class="input" name="accountId">${opt(accOpts, x.accountId)}</select></label>
    <label class="f" data-show="transfer saving"><span>Ke akaun</span><select class="input" name="toAccountId">${opt(accOpts, x.toAccountId, '—')}</select></label></div>
    ${D.debts.length ? `<label class="f" data-show="expense"><span>Bayaran hutang</span><select class="input" name="debtId">${opt(D.debts.map(d => [d.id, d.name]), x.debtId, '— Tiada —')}</select></label>` : ''}
    ${D.goals.length ? `<label class="f" data-show="saving"><span>Matlamat</span><select class="input" name="goalId">${opt(D.goals.map(g => [g.id, g.name]), x.goalId, '— Tiada —')}</select></label>` : ''}
    <label class="f"><span>Mula dari bulan</span><input class="input" type="month" name="startMonth" value="${x.startMonth}" ${x.lastRun ? 'disabled' : ''}></label>
    <label class="check"><input type="checkbox" name="active" ${x.active ? 'checked' : ''}> Aktif</label>
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="rDel">Padam</button>'}<button class="btn primary">Simpan</button></div></form>`, s => {
    const f = $('#rF', s);
    const setType = type => {
      f.type.value = type;
      $$('#rSeg button', s).forEach(b => b.classList.toggle('on', b.dataset.v === type));
      $$('[data-show]', s).forEach(el => el.classList.toggle('hidden', !el.dataset.show.split(' ').includes(type)));
      $('#rCat', s).innerHTML = opt(D.categories.filter(c => c.type === type && !c.system && !c.archived).map(c => [c.id, c.icon + ' ' + c.name]), x.categoryId, 'Pilih kategori');
    };
    setType(x.type);
    $('#rSeg', s).onclick = e => { const b = e.target.closest('button'); if (b) setType(b.dataset.v); };
    if (!isNew) $('#rDel', s).onclick = async () => {
      if (!(await confirmBox('Padam transaksi berulang ini?', 'Padam'))) return;
      D.recurring = D.recurring.filter(y => y.id !== r.id); closeSheet(); await commit('Dipadam');
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const v = formData(f);
      if (v.type !== 'transfer' && !v.categoryId) return toast('Pilih kategori', 'bad');
      if (v.type === 'transfer' && (!v.toAccountId || v.toAccountId === v.accountId)) return toast('Pilih akaun destinasi', 'bad');
      const rec = { ...(isNew ? { id: M.uid(), lastRun: '' } : r), name: v.name.trim(), type: v.type, amount: num(v.amount), day: Math.min(31, Math.max(1, +v.day || 1)),
        categoryId: v.type === 'transfer' ? '' : v.categoryId, accountId: v.accountId, toAccountId: v.toAccountId || '', debtId: v.type === 'expense' ? v.debtId || '' : '', goalId: v.type === 'saving' ? v.goalId || '' : '',
        startMonth: v.startMonth || x.startMonth, active: !!v.active };
      if (isNew) D.recurring.push(rec); else Object.assign(D.recurring.find(y => y.id === r.id), rec);
      const made = M.runRecurring(D);
      closeSheet(); await commit(made ? `Disimpan · ${made} transaksi dijana` : 'Disimpan ✓');
    };
  });
}

function goalForm(g = {}) {
  const isNew = !g.id;
  sheet(isNew ? 'Matlamat baharu' : 'Edit matlamat', `<form id="gF">
    <div class="two" style="grid-template-columns:80px 1fr"><label class="f"><span>Ikon</span><input class="input" name="icon" value="${esc(g.icon || '🎯')}" maxlength="4" style="text-align:center;font-size:22px"></label>
    <label class="f"><span>Nama matlamat</span><input class="input" name="name" value="${esc(g.name || '')}" placeholder="cth: Tabung Kecemasan" required maxlength="50"></label></div>
    <div class="two"><label class="f"><span>Sasaran (RM)</span><input class="input num" name="target" inputmode="decimal" value="${g.target || ''}" required></label>
    <label class="f"><span>Sudah ada (RM)</span><input class="input num" name="initial" inputmode="decimal" value="${g.initial || ''}" placeholder="0"></label></div>
    <label class="f"><span>Tarikh sasaran (pilihan)</span><input class="input" type="date" name="deadline" value="${g.deadline || ''}"></label>
    ${isNew ? `<div class="chips" style="margin-bottom:12px">${[['🆘', 'Tabung Kecemasan'], ['🚗', 'Cukai Jalan & Insurans'], ['🌙', 'Hari Raya'], ['🏠', 'Deposit Rumah'], ['✈️', 'Percutian'], ['🕋', 'Umrah']].map(([i, n]) => `<button type="button" class="chip" data-i="${i}" data-n="${n}">${i} ${n}</button>`).join('')}</div>` : ''}
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="gDel">Padam</button>'}<button class="btn primary">Simpan</button></div></form>`, s => {
    const f = $('#gF', s);
    $$('.chip', s).forEach(c => c.onclick = () => { f.icon.value = c.dataset.i; f.name.value = c.dataset.n; if (c.dataset.n === 'Tabung Kecemasan') { const v = Math.round(M.avgExpense(D, M.curMonth()) * 6); if (v) f.target.value = v; } });
    if (!isNew) $('#gDel', s).onclick = async () => {
      if (!(await confirmBox('Padam matlamat ini?', 'Padam'))) return;
      D.goals = D.goals.filter(x => x.id !== g.id); D.transactions.forEach(t => { if (t.goalId === g.id) t.goalId = ''; }); closeSheet(); await commit('Dipadam');
    };
    f.onsubmit = async e => {
      e.preventDefault(); const v = formData(f);
      const rec = { ...(isNew ? { id: M.uid() } : g), icon: v.icon || '🎯', name: v.name.trim(), target: num(v.target), initial: num(v.initial), deadline: v.deadline };
      if (isNew) D.goals.push(rec); else Object.assign(D.goals.find(x => x.id === g.id), rec);
      closeSheet(); await commit('Matlamat disimpan ✓');
    };
  });
}

function debtForm(d = {}) {
  const isNew = !d.id;
  sheet(isNew ? 'Hutang baharu' : 'Edit hutang', `<form id="dF">
    <label class="f"><span>Nama</span><input class="input" name="name" value="${esc(d.name || '')}" placeholder="cth: PTPTN, Kad Kredit Maybank" required maxlength="50"></label>
    <label class="f"><span>Jenis</span><select class="input" name="kind">${opt(M.DEBT_KINDS.map(k => [k, k]), d.kind || 'PTPTN')}</select></label>
    <div class="two"><label class="f"><span>Baki semasa (RM)</span><input class="input num" name="startBalance" inputmode="decimal" value="${d.startBalance || ''}" required></label>
    <label class="f"><span>Ansuran bulanan (RM)</span><input class="input num" name="monthly" inputmode="decimal" value="${d.monthly || ''}" required></label></div>
    <label class="f"><span>Kadar faedah / keuntungan (% setahun)</span><input class="input num" name="rate" inputmode="decimal" value="${d.rate || ''}" placeholder="cth PTPTN 1, kad kredit 15–18"></label>
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="dDel">Padam</button>'}<button class="btn primary">Simpan</button></div></form>`, s => {
    const f = $('#dF', s);
    if (!isNew) $('#dDel', s).onclick = async () => {
      if (!(await confirmBox('Padam hutang ini?', 'Padam'))) return;
      D.debts = D.debts.filter(x => x.id !== d.id); D.transactions.forEach(t => { if (t.debtId === d.id) t.debtId = ''; }); closeSheet(); await commit('Dipadam');
    };
    f.onsubmit = async e => {
      e.preventDefault(); const v = formData(f);
      const rec = { ...(isNew ? { id: M.uid() } : d), name: v.name.trim(), kind: v.kind, startBalance: num(v.startBalance), monthly: num(v.monthly), rate: num(v.rate) };
      if (isNew) D.debts.push(rec); else Object.assign(D.debts.find(x => x.id === d.id), rec);
      closeSheet(); await commit('Hutang disimpan ✓');
    };
  });
}

function assetForm(a = {}) {
  const isNew = !a.id;
  sheet(isNew ? 'Aset baharu' : 'Edit aset', `<form id="sF">
    <label class="f"><span>Nama aset</span><input class="input" name="name" value="${esc(a.name || '')}" placeholder="cth: Rumah Bangi, KWSP Akaun 1" required maxlength="50"></label>
    <div class="two"><label class="f"><span>Jenis</span><select class="input" name="kind">${opt(M.ASSET_KINDS.map(k => [k, k]), a.kind || 'Hartanah')}</select></label>
    <label class="f"><span>Nilai semasa (RM)</span><input class="input num" name="value" inputmode="decimal" value="${a.value || ''}" required></label></div>
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="sDel">Padam</button>'}<button class="btn primary">Simpan</button></div></form>`, s => {
    const f = $('#sF', s);
    if (!isNew) $('#sDel', s).onclick = async () => { D.assets = D.assets.filter(x => x.id !== a.id); closeSheet(); await commit('Dipadam'); };
    f.onsubmit = async e => {
      e.preventDefault(); const v = formData(f);
      const rec = { ...(isNew ? { id: M.uid() } : a), name: v.name.trim(), kind: v.kind, value: num(v.value), updated: M.todayISO() };
      if (isNew) D.assets.push(rec); else Object.assign(D.assets.find(x => x.id === a.id), rec);
      closeSheet(); await commit('Aset disimpan ✓');
    };
  });
}

// ======================================================================= eksport
function periodTx(p) {
  const y = ui.month.slice(0, 4);
  return D.transactions.filter(t => p === 'all' || (p === 'year' ? t.date.startsWith(y) : M.monthOf(t.date) === ui.month)).sort((a, b) => a.date < b.date ? -1 : 1);
}
function exportCSV(p) {
  const { cat, acc } = M.indexes(D);
  const rows = [['Tarikh', 'Jenis', 'Kumpulan Bajet', 'Kategori', 'Catatan', 'Akaun', 'Ke Akaun', 'Jumlah (RM)']];
  for (const t of periodTx(p)) {
    const c = cat[t.categoryId];
    rows.push([M.fmtDate(t.date), t.type === 'adjust' ? 'Pelarasan' : M.TYPES[t.type].label, c && c.group !== 'income' ? M.GROUPS[c.group].label : '', c?.name || '', t.note || '', acc[t.accountId]?.name || '', acc[t.toAccountId]?.name || '', M.r2(t.amount).toFixed(2)]);
  }
  const csv = '\ufeff' + rows.map(r => r.map(v => { v = String(v); if (/^[=+\-@]/.test(v) && isNaN(v)) v = "'" + v; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(',')).join('\r\n');
  download(`wangku-transaksi-${p === 'all' ? 'semua' : p === 'year' ? ui.month.slice(0, 4) : ui.month}.csv`, csv, 'text/csv;charset=utf-8');
}
function report(p) {
  const y = ui.month.slice(0, 4);
  const months = p === 'year' ? Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`) : [ui.month];
  const tot = { income: 0, expense: 0, saving: 0, byCat: {} };
  const perMonth = months.map(m => { const s = M.monthStats(D, m); tot.income += s.income; tot.expense += s.expense; tot.saving += s.saving; for (const [k, v] of Object.entries(s.byCat)) tot.byCat[k] = (tot.byCat[k] || 0) + v; return [m, s]; });
  const incByCat = {};
  D.transactions.filter(t => t.type === 'income' && months.includes(M.monthOf(t.date))).forEach(t => { incByCat[t.categoryId] = (incByCat[t.categoryId] || 0) + +t.amount; });
  const { cat } = M.indexes(D);
  const nw = M.netWorth(D);
  const row = (a, b, cls = '') => `<tr><td>${a}</td><td class="r ${cls}">${b}</td></tr>`;
  $('#print').innerHTML = `
    <h1>Laporan Kewangan ${p === 'year' ? 'Tahunan ' + y : M.monthLabel(ui.month, true)}</h1>
    <div>${esc(D.settings.name || '')} · ${esc(D.settings.email || '')} · Dijana ${M.fmtDate(M.todayISO())} oleh ${APP_NAME}</div>
    <h2>Ringkasan</h2><table>${row('Jumlah pendapatan', M.rm(tot.income))}${row('Jumlah perbelanjaan', M.rm(tot.expense))}${row('Simpanan & pelaburan', M.rm(tot.saving))}${row('Aliran tunai bersih', M.rm(tot.income - tot.expense))}${row('Kadar simpanan', M.pct(tot.income ? tot.saving / tot.income : NaN))}</table>
    <h2>Pendapatan ikut kategori</h2><table><tr><th>Kategori</th><th class="r">RM</th></tr>${Object.entries(incByCat).map(([k, v]) => row(esc(cat[k]?.name || '-'), M.rm(v))).join('') || row('Tiada', '-')}</table>
    <h2>Perbelanjaan & simpanan ikut kategori</h2><table><tr><th>Kategori</th><th class="r">RM</th></tr>${Object.entries(tot.byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => row(`${esc(cat[k]?.name || '-')} <small>(${M.GROUPS[cat[k]?.group]?.label || ''})</small>`, M.rm(v))).join('') || row('Tiada', '-')}</table>
    ${p === 'year' ? `<h2>Bulanan</h2><table><tr><th>Bulan</th><th class="r">Pendapatan</th><th class="r">Perbelanjaan</th><th class="r">Simpanan</th><th class="r">Bersih</th></tr>${perMonth.map(([m, s]) => `<tr><td>${M.monthLabel(m)}</td><td class="r">${M.rm(s.income)}</td><td class="r">${M.rm(s.expense)}</td><td class="r">${M.rm(s.saving)}</td><td class="r">${M.rm(s.net)}</td></tr>`).join('')}</table>` : ''}
    <h2>Nilai bersih (semasa)</h2><table>${row('Baki akaun', M.rm(nw.accounts))}${row('Aset lain', M.rm(nw.assets))}${row('Hutang', '-' + M.rm(nw.debts))}${row('<b>Nilai bersih</b>', '<b>' + M.rm(nw.total) + '</b>')}</table>
    ${D.debts.length ? `<h2>Hutang</h2><table><tr><th>Hutang</th><th class="r">Baki</th><th class="r">Ansuran</th></tr>${D.debts.map(d => `<tr><td>${esc(d.name)}</td><td class="r">${M.rm(M.debtBalance(D, d))}</td><td class="r">${M.rm(d.monthly)}</td></tr>`).join('')}</table>` : ''}
    <h2>Senarai transaksi</h2><table><tr><th>Tarikh</th><th>Kategori</th><th>Catatan</th><th class="r">RM</th></tr>${periodTx(p).map(t => `<tr><td>${M.fmtDate(t.date)}</td><td>${esc(cat[t.categoryId]?.name || (t.type === 'transfer' ? 'Pindahan' : ''))}</td><td>${esc(t.note || '')}</td><td class="r">${t.type === 'income' ? '' : '-'}${M.r2(Math.abs(t.amount)).toFixed(2)}</td></tr>`).join('')}</table>`;
  setTimeout(() => window.print(), 100);
}
function backup() {
  const { sync, gbackup, ...rest } = D;
  download(`wangku-sandaran-${M.todayISO()}.json`, JSON.stringify({ app: 'WangKu', exported: new Date().toISOString(), data: rest }, null, 1), 'application/json');
}
async function encryptedBackup() {
  const pass = await askBackupPass(true);
  if (!pass) return;
  toast('Menyulitkan sandaran (AES-256)…');
  const { sync, gbackup, ...rest } = D;
  const env = await V.encryptBackup({ app: 'WangKu', exported: new Date().toISOString(), data: rest }, pass);
  download(`wangku-sandaran-${M.todayISO()}.wkbackup`, JSON.stringify(env), 'application/json');
  toast('🔐 Sandaran disulitkan (.wkbackup) dimuat turun ✓');
}
async function parseBackupFile(file) {
  const j = JSON.parse(await file.text());
  if (j?.app === 'WangKu-Encrypted') {
    const pass = await askBackupPass(false);
    if (!pass) return null;
    toast('Menyahsulit sandaran…');
    return await V.decryptBackup(j, pass);
  }
  return j;
}
async function importData(j) {
  if (!j || j.app !== 'WangKu' || !j.data?.transactions) throw new Error('Data tidak sah');
  const n = j.data.transactions.length;
  if (D.transactions.length && !(await confirmBox(`Masukkan ${n} transaksi${j.source ? ' (' + esc(j.source) + ')' : ''}? Data semasa dalam peranti akan diganti.`, 'Ya, masukkan', false))) return false;
  const sync = D.sync, settings = D.settings, gbackup = D.gbackup;
  D = M.ensureUpgrades({ ...M.defaultData(settings.email), ...j.data, sync, gbackup });
  D.settings = { ...D.settings, ...(j.data.settings || {}), name: settings.name || j.data.settings?.name || '', email: settings.email || '', autoLockMin: settings.autoLockMin || 3 };
  await commit(`${n} transaksi dimasukkan ✓`);
  return true;
}
async function restoreBackup(e) {
  const file = e.target.files[0]; if (!file) return;
  try {
    const j = await parseBackupFile(file);
    if (j) await importData(j);
  } catch (err) { toast(err.message || 'Fail sandaran tidak sah', 'bad'); }
}
let pendingImport = null;
async function readImportHash() {
  const h = location.hash;
  if (!h.startsWith('#import=') && !h.startsWith('#importz=')) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const raw = h.slice(h.indexOf('=') + 1).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(raw + '='.repeat((4 - raw.length % 4) % 4));
    let bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    if (h.startsWith('#importz=')) {
      const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      bytes = new Uint8Array(await new Response(st).arrayBuffer());
    }
    pendingImport = JSON.parse(new TextDecoder().decode(bytes));
  } catch { pendingImport = null; toast('Pautan import tidak sah', 'bad'); }
}

// ======================================================================= tindakan
const ACTS = {
  addTx: () => txForm(),
  editTx: el => txForm(D.transactions.find(t => t.id === el.dataset.id)),
  mPrev: () => { ui.month = M.addMonths(ui.month, -1); render(); },
  mNext: () => { ui.month = M.addMonths(ui.month, 1); render(); },
  fType: el => { ui.f.type = el.dataset.v; render(); },
  planTab: el => { ui.planTab = el.dataset.v; render(); },
  studioTab: el => { ui.studioTab = el.dataset.v; render(); },
  autoTab: el => { ui.autoTab = el.dataset.v; render(); },
  openRoadmap: () => { ui.planTab = 'peta'; go('planner'); },
  openAnalytics: () => { ui.planTab = 'analitik'; go('planner'); },
  openBudget: () => { ui.planTab = 'bajet'; go('planner'); },
  openCalc: () => { ui.planTab = 'kalkulator'; go('planner'); },
  openImpulse: () => { ui.studioTab = 'impuls'; go('studio'); },
  openWorkCost: () => { ui.studioTab = 'masakerja'; go('studio'); },
  openSplit: () => { ui.studioTab = 'split'; go('studio'); },
  openWizard: () => wizardFlow(),
  toggleMode: async () => {
    D.settings.mode = D.settings.mode === 'simple' ? 'pro' : 'simple';
    await commit(D.settings.mode === 'simple' ? '🌿 Mod Ringkas diaktifkan' : '⚡ Mod Pro diaktifkan');
  },
  toggleLargeText: async () => {
    D.settings.largeText = !D.settings.largeText;
    applyLargeText(D.settings.largeText);
    await commit(D.settings.largeText ? '🔍 Saiz teks besar diaktifkan' : 'Saiz teks normal');
  },
  trySampleNotif: el => {
    const s = A.SAMPLE_NOTIFS[+el.dataset.i];
    const ta = $('#pasteBankTxt');
    if (s && ta) ta.value = (ta.value ? ta.value + '\n' : '') + s.text;
  },
  approveInbox: async el => {
    const idx = (D.inbox || []).findIndex(x => x.id === el.dataset.id);
    if (idx < 0) return;
    const it = D.inbox[idx];
    const accId = it.accountId || D.accounts.find(a => !a.archived)?.id || '';
    const catId = it.type === 'transfer' ? '' : (it.categoryId || D.categories.find(c => c.type === it.type && !c.system && !c.archived)?.id || '');
    D.transactions.push({ id: M.uid(), date: it.date, type: it.type, amount: it.amount, note: it.note, accountId: accId, toAccountId: '', categoryId: catId, goalId: '', debtId: '', createdAt: Date.now() });
    D.inbox.splice(idx, 1);
    await commit('✓ Transaksi disahkan & direkod (+15 XP)');
  },
  approveAllInbox: async () => {
    const list = D.inbox || [];
    if (!list.length) return;
    const defAcc = D.accounts.find(a => !a.archived)?.id || '';
    for (const it of list) {
      const catId = it.type === 'transfer' ? '' : (it.categoryId || D.categories.find(c => c.type === it.type && !c.system && !c.archived)?.id || '');
      D.transactions.push({ id: M.uid(), date: it.date, type: it.type, amount: it.amount, note: it.note, accountId: it.accountId || defAcc, toAccountId: '', categoryId: catId, goalId: '', debtId: '', createdAt: Date.now() });
    }
    const n = list.length;
    D.inbox = [];
    await commit(`✓ ${n} transaksi auto disahkan & direkod!`);
  },
  dropInbox: async el => {
    D.inbox = (D.inbox || []).filter(x => x.id !== el.dataset.id);
    await commit('Item peti masuk diabaikan');
  },
  fetchWebhookKey: async () => {
    try {
      const j = await authed('webhookKey', {});
      D.sync.webhookKey = j.key;
      await V.save(D);
      render();
      toast('🔑 Kunci Webhook berjaya diambil ✓');
    } catch (e) { toast(e.message, 'bad'); }
  },
  rotateWebhookKey: async () => {
    if (!(await confirmBox('Putar semula Kunci Webhook? Kunci lama akan terbatal serta-merta dan anda perlu kemas kini MacroDroid / Shortcuts dengan kunci baharu.', 'Putar Kunci'))) return;
    try {
      const j = await authed('webhookKey', { rotate: true });
      D.sync.webhookKey = j.key;
      await V.save(D);
      render();
      toast('🔄 Kunci Webhook baharu dijana & kunci lama dibatalkan ✓');
    } catch (e) { toast(e.message, 'bad'); }
  },
  copyWebhookPayload: async () => {
    const payload = JSON.stringify({ action: 'ingest', key: D.sync.webhookKey || 'KUNCI_WEBHOOK_ANDA', source: '{not_app_name}', text: '{notification}' }, null, 2);
    await copySecret(payload, 'JSON Payload disalin ✓ (dipadam dari papan keratan dalam 30 saat)');
  },
  openNativeNotif: async () => {
    const np = nativePlugin();
    if (np?.openNotificationSettings) { await np.openNotificationSettings(); }
    else toast('Ciri ini aktif apabila dijalankan sebagai App Android Natif (Capacitor).');
  },
  enableBio: async () => {
    try { await V.enableBiometric(); render(); toast('👆 Buka kunci Biometrik diaktifkan ✓'); }
    catch (e) { toast(e.message, 'bad'); }
  },
  disableBio: async () => {
    await V.disableBiometric(); render(); toast('Biometrik dimatikan');
  },
  backupEnc: () => encryptedBackup(),
  addSinking: async el => {
    const p = A.SINKING_PRESETS[+el.dataset.i];
    if (!p) return;
    D.goals.push({ id: M.uid(), icon: p.icon, name: p.name, target: p.target, initial: 0, deadline: M.addMonths(M.curMonth(), p.months) + '-01' });
    await commit(`🌙 ${p.name} ditambah ke Matlamat ✓`);
  },
  logMySplit: () => {
    const sp = ui.split;
    const base = Number(sp.total) || 0;
    const grand = base + (sp.svc ? base * 0.1 : 0) + (sp.sst ? base * 0.06 : 0);
    const each = M.r2(grand / Math.max(1, parseInt(sp.people, 10) || 1));
    const cat = D.categories.find(c => /makan luar|makan & minum/i.test(c.name));
    txForm({}, { type: 'expense', amount: each, categoryId: cat?.id || '', note: `${sp.place || 'Makan Bersama'} (bahagian saya 1/${sp.people})` });
  },
  copySplit: async () => {
    const sp = ui.split;
    const base = Number(sp.total) || 0;
    const grand = base + (sp.svc ? base * 0.1 : 0) + (sp.sst ? base * 0.06 : 0);
    const ppl = Math.max(1, parseInt(sp.people, 10) || 1);
    const each = grand / ppl;
    const txt = `🍽️ Bahagi Bil: ${sp.place || 'Makan Bersama'}\nJumlah bil: ${M.rm(grand)} (${ppl} orang)\nBahagian seorang: *${M.rm(each)}*\nTerima kasih! — Dikira dengan WangKu`;
    try { await navigator.clipboard.writeText(txt); toast('Mesej WhatsApp disalin ✓'); }
    catch { toast('Tidak dapat menyalin automatik', 'warn'); }
  },
  setRate: el => { ui.calc.rate = parseFloat(el.dataset.v); render(); },
  setFam: async el => { D.settings.familyStatus = el.dataset.v; await commit('Status dikemas kini ✓'); },
  togglePrivacy: () => { ui.privacy = !ui.privacy; applyPrivacy(); render(); toast(ui.privacy ? 'Mod Privasi aktif 👁️‍🗨️' : 'Jumlah RM dipaparkan'); },
  cycleTheme: async () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'aurora';
    const next = THEMES[(THEMES.findIndex(t => t.id === cur) + 1) % THEMES.length];
    applyTheme(next.id);
    if (D) { D.settings.theme = next.id; await V.save(D); }
    render();
    toast('Tema: ' + next.name + ' ✨');
  },
  setTheme: async el => {
    applyTheme(el.dataset.v);
    if (D) { D.settings.theme = el.dataset.v; await V.save(D); }
    render();
    toast('Tema ditukar ✓');
  },
  addImpulse: () => impulseForm(),
  freezePrice: () => impulseForm(ui.calc.testPrice || 250),
  skipImpulse: async el => {
    const item = (D.impulseVault || []).find(x => x.id === el.dataset.id);
    if (!item) return;
    item.status = 'skipped';
    item.resolvedAt = Date.now();
    await commit(`🎉 Tahniah! Anda jimat ${M.rm(item.price, 0)} (+60 XP)`);
  },
  buyImpulse: el => {
    const item = (D.impulseVault || []).find(x => x.id === el.dataset.id);
    if (!item) return;
    item.status = 'bought';
    item.resolvedAt = Date.now();
    V.save(D);
    txForm({}, { type: 'expense', amount: item.price, note: item.name });
  },
  toggleChal: async el => {
    const key = el.dataset.c, n = +el.dataset.n;
    D.challenges ||= { rm10: [], noSpend: [] };
    const arr = D.challenges[key] ||= [];
    const idx = arr.indexOf(n);
    if (idx >= 0) arr.splice(idx, 1); else arr.push(n);
    await commit(idx >= 0 ? 'Petak dinyahpilih' : (key === 'rm10' ? 'RM10 disimpan! +20 XP ✨' : 'Hari jimat direkod! +25 XP 🔥'));
  },
  copyWrapped: async () => {
    const w = S.monthlyWrapped(D, ui.month);
    const txt = `✨ WangKu Wrapped (${M.monthLabel(ui.month, true)})\n${w.persona.icon} Persona: ${w.persona.title} (${w.persona.badge})\n📊 Skor Kesihatan: ${w.score ?? '–'}/100\n🏆 Kategori Teratas: ${w.topCat}\n🧊 Impuls Ditumpaskan: ${M.rm(w.beatenAmt, 0)}\n— WangKu 2.0`;
    try { await navigator.clipboard.writeText(txt); toast('Kad Wrapped disalin ke papan keratan ✓'); }
    catch { toast('Tidak dapat menyalin secara automatik', 'warn'); }
  },
  loadDemo: async () => {
    if (D.transactions.length && !(await confirmBox('Muat Data Demo realistik Malaysia? Data semasa dalam peranti ini akan diganti.', 'Muat Data Demo', false))) return;
    const sync = D.sync, gbackup = D.gbackup;
    D = S.demoData(D.settings.email || '');
    D.sync = sync; D.gbackup = gbackup;
    await commit('✨ Data Demo Malaysia dimuatkan! Terokai semua ciri.');
  },
  reconcile: el => reconcile(D.accounts.find(a => a.id === el.dataset.id)),
  editAcc: el => accForm(D.accounts.find(a => a.id === el.dataset.id)),
  editCat: el => catForm(D.categories.find(c => c.id === el.dataset.id)),
  editBudget: el => budgetForm(D.categories.find(c => c.id === el.dataset.id)),
  editRec: el => recForm(D.recurring.find(r => r.id === el.dataset.id)),
  editGoal: el => goalForm(D.goals.find(g => g.id === el.dataset.id)),
  editDebt: el => debtForm(D.debts.find(d => d.id === el.dataset.id)),
  editAsset: el => assetForm(D.assets.find(a => a.id === el.dataset.id)),
  goalAdd: el => { const cat = D.categories.find(c => c.type === 'saving' && /tabung khas|kecemasan/i.test(c.name)); txForm({}, { type: 'saving', goalId: el.dataset.id, categoryId: cat?.id || '', note: D.goals.find(g => g.id === el.dataset.id)?.name }); },
  debtPay: el => {
    const d = D.debts.find(x => x.id === el.dataset.id);
    const cat = D.categories.find(c => d.kind === 'Pinjaman Kereta' ? c.name === 'Ansuran Kereta' : d.kind === 'Pinjaman Perumahan' ? c.name.startsWith('Sewa') : c.name === 'Bayaran Hutang Tambahan');
    txForm({}, { type: 'expense', debtId: d.id, amount: d.monthly, categoryId: cat?.id || '', note: 'Bayaran ' + d.name });
  },
  incomeSet: () => sheet('Anggaran pendapatan bulanan', `<form id="iF"><p class="small muted" style="margin-top:0">Gaji bersih selepas KWSP/PERKESO/PCB. Digunakan untuk cadangan 50/30/20, Baki Selamat harian & Kos Masa Kerja.</p>
    <label class="f amount-wrap"><span class="cur">RM</span><input class="input amount num" name="v" inputmode="decimal" value="${D.settings.monthlyIncome || ''}"></label>
    <button class="btn block primary">Simpan</button></form>`, s => { $('#iF', s).onsubmit = async e => { e.preventDefault(); D.settings.monthlyIncome = num(e.target.v.value); closeSheet(); await commit('Disimpan ✓'); }; }),
  csv: el => exportCSV(el.dataset.p),
  report: el => report(el.dataset.p),
  backup,
  syncNow: () => { if (!D.sync.url) return go('sync'); syncNow(); },
  copyCode: async () => {
    try { const t = await (await fetch('apps-script/Code.gs')).text(); await navigator.clipboard.writeText(t); toast('Kod disalin ✓'); }
    catch { window.open('apps-script/Code.gs', '_blank'); }
  },
  gOn: () => enableGBackup(),
  gBackup: () => gBackupNow(),
  gOff: async () => { if (!(await confirmBox('Matikan backup Google?', 'Matikan'))) return; D.gbackup = null; await commit('Backup Google dimatikan'); },
  pullNow: () => { D.sync.rev = 0; pullRemote(false); },
  testUrl: async () => {
    const url = $('#syncForm [name=url]').value.trim();
    try { const j = await api('ping', {}, url); toast(`✓ Bersambung ke ${j.app} v${j.version}`); } catch (e) { toast(e.message, 'bad'); }
  },
  unlinkSheet: async () => {
    if (!(await confirmBox('Putuskan sambungan Google Sheet?', 'Putuskan'))) return;
    D.sync = { ...D.sync, url: '', token: '', rev: 0, dirty: false }; await commit('Sambungan diputuskan');
  },
  setPin: () => pinSetup(),
  removePin: async () => { await V.removePin(); await refreshLockable(); toast('PIN dibuang'); render(); },
  lockNow: () => lockable ? lockApp() : pinSetup(),
  install: async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); },
  hideBk: () => { localStorage.setItem('wk_hideBk', '1'); render(); },
  hidePin: () => { localStorage.setItem('wk_hidePin', '1'); render(); },
  hideInstall: () => { localStorage.setItem('wk_hideInstall', '1'); render(); },
  notifPerm: async () => {
    if (!('Notification' in window)) return toast('Peranti ini tidak menyokong notifikasi', 'bad');
    const p = await Notification.requestPermission();
    toast(p === 'granted' ? 'Notifikasi diaktifkan ✓' : 'Kebenaran ditolak', p === 'granted' ? '' : 'bad'); render();
  },
  wipe: async () => {
    if (!(await confirmBox(D.sync.token ? 'Log keluar dan padam semua data dari peranti ini?' : 'Data dalam peranti akan dipadam. Teruskan?', 'Padam & log keluar'))) return;
    await V.wipe(); D = null; location.reload();
  },
};

document.addEventListener('click', e => {
  const nav = e.target.closest('[data-nav]');
  if (nav && D) { e.preventDefault(); return go(nav.dataset.nav); }
  const el = e.target.closest('[data-act]');
  if (el && ACTS[el.dataset.act] && D) { e.preventDefault(); ACTS[el.dataset.act](el, e); }
});

// ======================================================================= aliran keselamatan
function pinSetup() {
  let first = '';
  const pad = (title) => `<p class="small muted" style="text-align:center;margin:0" id="pinTitle">${title}</p><div class="pindots" id="pinDots">${'<i></i>'.repeat(6)}</div>
    <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button type="button" data-k="${k}">${k}</button>`).join('')}</div>`;
  sheet('Tetapkan PIN 6 digit', pad('Masukkan PIN baharu'), s => {
    let cur = '';
    const dots = () => $$('#pinDots i', s).forEach((d, i) => d.classList.toggle('on', i < cur.length));
    $('.pinpad', s).onclick = async e => {
      const k = e.target.closest('button')?.dataset.k; if (k === undefined) return;
      cur = k === '⌫' ? cur.slice(0, -1) : (cur + k).slice(0, 6); dots();
      if (cur.length < 6) return;
      if (!first) { first = cur; cur = ''; dots(); $('#pinTitle', s).textContent = 'Sahkan PIN'; return; }
      if (cur !== first) { first = ''; cur = ''; dots(); $('#pinTitle', s).textContent = 'PIN tidak sepadan. Cuba lagi'; $('#pinDots', s).classList.add('shake'); setTimeout(() => $('#pinDots', s)?.classList.remove('shake'), 400); return; }
      await V.setPin(cur); await refreshLockable(); closeSheet(); toast('PIN ditetapkan ✓'); render();
    };
  });
}

async function changePasswordFlow(e) {
  e.preventDefault();
  const v = formData(e.target);
  if (v.pw.length < 8) return toast('Kata laluan baharu min 8 aksara', 'bad');
  if (v.pw !== v.pw2) return toast('Pengesahan kata laluan tidak sepadan', 'bad');
  const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Memproses…';
  try {
    await V.changePassword(v.old, v.pw);
    if (D.sync.url && D.sync.token) {
      const oldA = await V.authKey(D.sync.email, v.old), newA = await V.authKey(D.sync.email, v.pw);
      const j = await authed('changePassword', { oldAuthKey: oldA, newAuthKey: newA });
      D.sync.token = j.token; D.sync.authKey = newA;
    }
    await V.save(D);
    e.target.reset(); toast('Kata laluan ditukar ✓');
  } catch (err) {
    try { await V.changePassword(v.pw, v.old); } catch { }
    toast(err.message, 'bad');
  }
  btn.disabled = false; btn.textContent = 'Tukar kata laluan';
}

async function connectSheetFlow(url) {
  const hasPw = await V.hasPassword();
  sheet('Sambung Google Sheet', `<form id="csF"><p class="small muted" style="margin-top:0">E-mel & kata laluan ini melindungi data anda dalam Google Sheet.</p>
    <label class="f"><span>E-mel peribadi</span><input class="input" type="email" name="email" value="${esc(D.settings.email || '')}" required autocomplete="email"></label>
    <label class="f"><span>${hasPw ? 'Kata laluan WangKu anda' : 'Cipta kata laluan (min 8 aksara)'}</span><input class="input" type="password" name="pw" required minlength="${hasPw ? 1 : 8}"></label>
    <div id="csErr"></div><button class="btn block primary">Sambung</button></form>`, s => {
    $('#csF', s).onsubmit = async e => {
      e.preventDefault();
      const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Menyambung…';
      try {
        const pw = e.target.pw.value;
        const email = e.target.email.value.trim().toLowerCase();
        if (hasPw && !(await V.verifyPassword(pw))) throw new Error('Kata laluan salah');
        const ak = await V.authKey(email, pw);
        let j;
        try { j = await api('register', { email, authKey: ak }, url); }
        catch (err) { if (/sudah didaftarkan/.test(err.message)) j = await api('login', { email, authKey: ak }, url); else throw err; }
        if (!hasPw) await V.setPassword(pw);
        D.settings.email = email;
        D.sync = { ...D.sync, url, email, token: j.token, authKey: ak, rev: 0 };
        await V.save(D);
        closeSheet();
        const p = await api('pull', { token: j.token }, url);
        if (!p.empty) { D.sync.rev = 0; resolveConflict(p); }
        else { await syncNow(true); toast('Bersambung ke Google Sheet ✓'); }
        render();
      } catch (err) {
        $('#csErr', s).innerHTML = `<div class="err-box">${esc(err.message)}</div>`;
        btn.disabled = false; btn.textContent = 'Sambung';
      }
    };
  });
}

// ======================================================================= skrin auth & selamat datang
function pwStrength(p) {
  let s = 0;
  if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

function welcome() {
  D = null;
  root.innerHTML = `<div class="auth">
    <div class="row between" style="margin-bottom:20px">
      <div class="brand" style="margin:0"><span class="logo">RM</span><span>${APP_NAME}</span><span class="tag">2.0</span></div>
      <button class="icon-btn" id="wTheme" title="Tukar tema">${icon('palette', 18)}</button>
    </div>
    <h1>Kokpit kewangan masa depan anda.</h1>
    <p class="lead">Kawal setiap ringgit dengan gaya futuristik — perancang kewangan peribadi Malaysia, peti sejuk impuls, kos masa kerja, persona bulanan & penyulitan AES-256.</p>
    <div class="feat">
      <div><span style="font-size:22px">🧭</span><span><b>Perancang Kewangan Mudah</b>Peta 6 peringkat, 50/30/20, meter DSR AKPK, kompaun ASB/KWSP & Zakat.</span></div>
      <div><span style="font-size:22px">🧊</span><span><b>Peti Sejuk Impuls & Kos Masa Kerja</b>Tumpaskan belian spontan & lihat berapa jam hidup kos setiap ringgit.</span></div>
      <div><span style="font-size:22px">✨</span><span><b>WangKu Wrapped, Gamifikasi & Co-Pilot</b>Persona kewangan bulanan, XP, cabaran simpanan & Baki Selamat harian.</span></div>
    </div>
    <div class="stack">
      <button class="btn primary block" id="goWiz" style="padding:15px;font-size:16.5px">🪄 Mula Pantas (Wizard 30 Saat) →</button>
      <button class="btn accent block" id="goDemo" style="padding:13px">✨ Cuba Dengan Data Demo Malaysia</button>
      <button class="btn block" id="goNew" style="padding:12px">Terus ke Kokpit Kosong</button>
    </div>
    <div class="row" style="justify-content:center;gap:8px;margin-top:14px;flex-wrap:wrap">
      ${G.configured() ? '<button class="btn sm" id="goG">☁️ Pulihkan dari Google</button>' : ''}
      <label class="btn sm" style="cursor:pointer">💾 Pulihkan dari fail<input type="file" accept=".wkbackup,.json,application/json" id="goFile" hidden></label>
    </div>
    <p class="tiny muted" style="text-align:center;margin-top:18px">Percuma · AES-256 dalam peranti · <a href="privasi.html" target="_blank">Privasi & Terma</a> · <a href="#" id="goLogin">Lanjutan</a></p>
  </div>`;
  $('#wTheme').onclick = () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'aurora';
    const next = THEMES[(THEMES.findIndex(t => t.id === cur) + 1) % THEMES.length];
    applyTheme(next.id);
    toast('Tema: ' + next.name);
  };
  const begin = async (data, gbackup) => {
    D = M.ensureUpgrades(data || M.defaultData(''));
    D.settings.theme = document.documentElement.getAttribute('data-theme') || 'aurora';
    if (gbackup) D.gbackup = gbackup;
    await V.createDeviceVault(D);
    startApp(true);
  };
  const g = $('#goG'); if (g) g.onclick = async () => { const r = await restoreFromGoogle(); if (r) { await begin({ ...M.defaultData(''), ...r.data, sync: M.defaultData('').sync }, r.gbackup); toast(`${r.data.transactions.length} transaksi dipulihkan ✓`); } };
  $('#goFile').onchange = async e => {
    try {
      const j = await parseBackupFile(e.target.files[0]);
      if (!j) return;
      if (j.app !== 'WangKu' || !j.data?.transactions) throw new Error('Fail sandaran tidak sah');
      await begin({ ...M.defaultData(''), ...j.data, sync: M.defaultData('').sync });
      toast(`${j.data.transactions.length} transaksi dipulihkan ✓`);
    } catch (err) { toast(err.message || 'Fail sandaran tidak sah', 'bad'); }
  };
  $('#goNew').onclick = async () => {
    $('#goNew').disabled = true;
    await begin(M.defaultData(''));
    toast('Selamat datang ke WangKu 2.1! 🚀');
  };
  $('#goWiz').onclick = async () => {
    $('#goWiz').disabled = true;
    await begin(M.defaultData(''));
    setTimeout(() => wizardFlow(), 250);
  };
  $('#goDemo').onclick = async () => {
    $('#goDemo').disabled = true;
    await begin(S.demoData(''));
    toast('✨ Data Demo dimuatkan — cuba terokai Kokpit, Perancang & Studio!');
  };
  $('#goLogin').onclick = e => { e.preventDefault(); authForm('login'); };
}

function authForm(mode) {
  const isNew = mode === 'new';
  root.innerHTML = `<div class="auth">
    <button class="back" id="authBack">${icon('left', 18)} Kembali</button>
    <h1>${isNew ? 'Akaun baharu' : 'Log masuk'}</h1>
    <p class="lead">${isNew ? 'E-mel & kata laluan ini melindungi data anda.' : 'Log masuk dengan e-mel & kata laluan Google Sheet anda.'}</p>
    <form id="authF" autocomplete="on">
      ${isNew ? `<label class="f"><span>Nama panggilan</span><input class="input" name="name" placeholder="cth: Aisyah" maxlength="30"></label>` : ''}
      <label class="f"><span>E-mel peribadi</span><input class="input" type="email" name="email" required inputmode="email"></label>
      <label class="f"><span>Kata laluan ${isNew ? '(min 8 aksara)' : ''}</span><input class="input" type="password" name="pw" required minlength="${isNew ? 8 : 1}">${isNew ? '<div class="pw-meter"><span id="pwm"></span></div>' : ''}</label>
      ${isNew ? `<label class="f"><span>Sahkan kata laluan</span><input class="input" type="password" name="pw2" required></label>` : ''}
      <label class="f"><span>URL Google Sheet (Apps Script Web App)</span><input class="input" name="url" placeholder="https://script.google.com/macros/s/…/exec" ${isNew ? '' : 'required'} inputmode="url" autocomplete="off"></label>
      <p class="tiny muted" style="margin-top:-6px">Belum ada? Ikut <a href="panduan.html" target="_blank">panduan 5 minit</a>.</p>
      <div id="authErr"></div>
      <button class="btn primary block" id="authBtn">${isNew ? 'Buat akaun' : 'Log masuk'}</button>
    </form></div>`;
  $('#authBack').onclick = welcome;
  const f = $('#authF');
  if (isNew) f.pw.oninput = () => { const s = pwStrength(f.pw.value); const m = $('#pwm'); m.style.width = (s / 5 * 100) + '%'; m.style.background = ['var(--danger)', 'var(--danger)', 'var(--warn)', 'var(--warn)', 'var(--ok)', 'var(--ok)'][s]; };
  f.onsubmit = async e => {
    e.preventDefault();
    const v = formData(f);
    const email = v.email.trim().toLowerCase();
    const url = (v.url || '').trim();
    const err = m => { $('#authErr').innerHTML = `<div class="err-box">${esc(m)}</div>`; };
    if (isNew && v.pw !== v.pw2) return err('Pengesahan kata laluan tidak sepadan');
    if (url && checkUrl(url)) return err(checkUrl(url));
    const btn = $('#authBtn'); btn.disabled = true; btn.textContent = 'Sila tunggu…';
    try {
      let data;
      const ak = url ? await V.authKey(email, v.pw) : '';
      if (isNew) {
        data = M.defaultData(email);
        data.settings.name = (v.name || '').trim();
        if (url) {
          const j = await api('register', { email, authKey: ak }, url);
          data.sync = { ...data.sync, url, email, token: j.token, authKey: ak };
        }
      } else {
        const j = await api('login', { email, authKey: ak }, url);
        const p = await api('pull', { token: j.token }, url);
        data = p.empty ? M.defaultData(email) : M.fromSheet(p.data, M.defaultData(email));
        data.settings.email = email;
        data.sync = { url, email, token: j.token, authKey: ak, rev: p.empty ? 0 : p.rev, dirty: false, lastSync: Date.now(), sheetUrl: p.sheetUrl };
      }
      data = M.ensureUpgrades(data);
      await V.createVault(v.pw, data);
      await V.keepOpen();
      D = data;
      startApp(true);
      if (isNew && url) syncNow(true);
    } catch (ex) {
      err(ex.message);
      btn.disabled = false; btn.textContent = isNew ? 'Buat akaun' : 'Log masuk';
    }
  };
}

async function lockScreen(usePw) {
  D = null;
  closeSheet();
  const pinMode = !usePw && await V.hasPin();
  const bioMode = await V.hasBiometric();
  root.innerHTML = `<div class="auth" style="text-align:center">
    <div class="brand" style="justify-content:center"><span class="logo">RM</span><span>${APP_NAME}</span></div>
    <h1>Selamat kembali</h1>
    <p class="lead">${pinMode ? 'Masukkan PIN 6 digit anda' : 'Masukkan kata laluan untuk membuka peti besi data'}</p>
    <div id="lockErr"></div>
    ${bioMode ? `<button class="btn primary block" id="bioUnlock" style="margin-bottom:14px">👆 Buka Dengan Cap Jari / Face ID</button>` : ''}
    ${pinMode ? `<div class="pindots" id="pinDots">${'<i></i>'.repeat(6)}</div>
      <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button type="button" data-k="${k}">${k}</button>`).join('')}</div>
      <button class="back" style="margin:22px auto 0" id="usePw">${await V.hasPassword() ? 'Guna kata laluan' : 'Lupa PIN?'}</button>`
      : `<form id="lockF" style="text-align:left"><label class="f"><span>Kata laluan</span><input class="input" type="password" name="pw" required autocomplete="current-password" autofocus></label>
      <button class="btn primary block" id="lockBtn">Buka</button></form>
      <button class="back" style="margin:22px auto 0" id="forgot">Lupa kata laluan?</button>`}
  </div>`;
  const fail = m => { $('#lockErr').innerHTML = `<div class="err-box">${esc(m)}</div>`; };
  const bioBtn = $('#bioUnlock');
  if (bioBtn) bioBtn.onclick = async () => {
    try { D = M.ensureUpgrades(await V.unlockWithBiometric()); startApp(); }
    catch (ex) { fail(ex.message || 'Biometrik dibatalkan — sila guna PIN'); }
  };
  if (pinMode) {
    let cur = '';
    const dots = () => $$('#pinDots i').forEach((d, i) => d.classList.toggle('on', i < cur.length));
    $('#usePw').onclick = async () => (await V.hasPassword()) ? lockScreen(true) : forgotHelp();
    const press = async k => {
      cur = k === '⌫' ? cur.slice(0, -1) : (cur + k).slice(0, 6); dots();
      if (cur.length === 6) {
        try { D = M.ensureUpgrades(await V.unlockWithPin(cur)); startApp(); }
        catch (e) { cur = ''; dots(); fail(e.message); $('#pinDots').classList.add('shake'); setTimeout(() => $('#pinDots')?.classList.remove('shake'), 400); if (!(await V.hasPin())) setTimeout(() => lockScreen(true), 1200); }
      }
    };
    $('.pinpad').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k !== undefined) press(k); };
    window.onkeydown = e => { if (!D && $('.pinpad')) { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('⌫'); } };
  } else {
    $('#lockF').onsubmit = async e => {
      e.preventDefault();
      const b = $('#lockBtn'); b.disabled = true; b.textContent = 'Membuka…';
      try { D = M.ensureUpgrades(await V.unlockWithPassword(e.target.pw.value)); startApp(); }
      catch (ex) { fail(ex.message); b.disabled = false; b.textContent = 'Buka'; }
    };
    $('#forgot').onclick = () => forgotHelp();
  }
}

function forgotHelp() {
  sheet('Lupa PIN / kata laluan', `<p class="small">Data dalam peranti disulitkan dengan kata laluan anda — tiada sesiapa boleh membukanya tanpa kata laluan.</p>
    <button class="btn block danger" id="reset">Padam data peranti & mula semula</button>`, s => {
    $('#reset', s).onclick = async () => { if (await confirmBox('Padam semua data dalam peranti ini?', 'Padam')) { await V.wipe(); location.reload(); } };
  });
}

let lockable = false;
async function refreshLockable() { lockable = !(await V.isOpenDevice()); }
function lockApp() {
  if (!lockable) return;
  V.lock();
  lockScreen();
}

function startApp(fresh) {
  window.onkeydown = null;
  D = M.ensureUpgrades(D);
  if (D.settings.theme) applyTheme(D.settings.theme);
  applyLargeText(!!D.settings.largeText);
  ui.view = 'home';
  ui.month = M.curMonth();
  root.innerHTML = '';
  const made = M.runRecurring(D);
  shell();
  render();
  if (made) commit(`${made} transaksi berulang dijana`);
  if (!fresh) pullRemote();
  lastActive = Date.now();
  refreshLockable().then(() => { if (ui.view === 'home') render(); });
  if (pendingImport) { const j = pendingImport; pendingImport = null; setTimeout(() => importData(j).then(ok => { if (ok) { ui.month = M.curMonth(); render(); } }).catch(e => toast(e.message, 'bad')), 400); }
  const qs = new URLSearchParams(location.search);
  const shared = [qs.get('share_title'), qs.get('share_text'), qs.get('share_url')].filter(Boolean).join(' ').trim();
  if (shared) {
    history.replaceState(null, '', location.pathname);
    const items = A.parseBankBulk(D, shared, 'Kongsi Resit');
    if (items.length) {
      D.inbox ||= [];
      items.forEach(it => { if (!A.isDuplicateTx(D, it)) D.inbox.unshift(it); });
      ui.view = 'auto'; ui.autoTab = 'inbox';
      commit(`📥 ${items.length} transaksi dikesan daripada teks dikongsi!`);
    }
  } else if (qs.has('inbox')) {
    history.replaceState(null, '', location.pathname);
    ui.view = 'auto'; ui.autoTab = 'inbox'; render();
  } else if (qs.has('add')) {
    history.replaceState(null, '', location.pathname);
    setTimeout(() => txForm(), 300);
  }
}

// ======================================================================= kunci automatik
let lastActive = Date.now(), hiddenAt = 0;
['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }));
setInterval(() => { if (D && Date.now() - lastActive > (D.settings.autoLockMin || 3) * 60000) lockApp(); }, 15000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    setShield(true);
    if (D && D.sync.dirty) syncNow();
    if (D && G.hasToken() && D.gbackup?.key) { clearTimeout(gTimer); gBackupNow(true); }
  } else {
    setShield(false);
    if (D && hiddenAt && Date.now() - hiddenAt > (D.settings.autoLockMin || 3) * 60000) lockApp();
  }
});
window.addEventListener('blur', () => { if (D) setShield(true); });
window.addEventListener('focus', () => setShield(false));
// Jambatan App Android Natif (Capacitor BankNotificationListener -> Peti Masuk Auto setempat)
window.addEventListener('wangku:bank-notif', async e => {
  if (!D) return;
  const { source, text } = e.detail || {};
  const item = A.parseBankText(D, text, (source || 'Bank') + ' (Natif)');
  if (!item || A.isDuplicateTx(D, item)) return;
  D.inbox ||= [];
  D.inbox.unshift(item);
  await commit(`📥 Auto-kesan: ${item.note} (${M.rm(item.amount)})`);
});
addEventListener('hashchange', async () => { await readImportHash(); if (D && pendingImport) { const j = pendingImport; pendingImport = null; importData(j).catch(e => toast(e.message, 'bad')); } });
addEventListener('online', () => { if (D && D.sync.dirty) syncNow(); });
addEventListener('offline', () => { if (D) setSync('warn', 'Luar talian'); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; if (D) render(); });

// ======================================================================= mula
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
(async () => {
  if (!window.crypto?.subtle) {
    root.innerHTML = '<div class="auth"><h1>Sambungan tidak selamat</h1><p class="lead">Buka app ini melalui HTTPS (cth GitHub Pages) untuk ciri penyulitan.</p></div>';
    return;
  }
  await readImportHash();
  if (await V.isOpenDevice()) { D = M.ensureUpgrades(await V.unlockDevice()); startApp(); }
  else if (await V.hasVault()) lockScreen();
  else if (pendingImport) { D = M.defaultData(''); await V.createDeviceVault(D); startApp(true); }
  else welcome();
})();

window.__wk = { M, V, S, A, get D() { return D; } };
