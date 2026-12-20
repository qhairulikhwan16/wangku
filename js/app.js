import * as V from './vault.js';
import * as M from './data.js';
import * as G from './gdrive.js';

const APP_NAME = 'WangKu';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.getElementById('root');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let D = null;
const ui = { view: 'home', month: M.curMonth(), f: { q: '', type: '', acc: '', cat: '' }, sync: 'idle', syncMsg: '' };
let deferredInstall = null;

// ======================================================================= ikon
const IC = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  pie: '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M12 21 8 9l4-6 4 6z"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  cloud: '<path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.5 12 3.5 3.5 0 0 0 6 19z"/>',
};
const icon = (n, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;

// ======================================================================= utiliti UI
function toast(msg, kind = '') {
  $$('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3200);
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
    throw new Error('Tiada sambungan ke Google Sheet. Semak: (1) URL ialah "Web app URL" yang berakhir /exec, (2) "Who has access" = Anyone (bukan "Anyone with Google account"), (3) anda sudah tekan Authorize semasa Deploy. Jika anda ubah tetapan, buat Deploy → New deployment dan salin URL baharu.');
  }
  let j;
  try { j = await r.json(); } catch { throw new Error('Respons Google Sheet tidak sah. Pastikan kod Code.gs ditampal penuh dan di-deploy sebagai Web app dengan akses "Anyone".'); }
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
  } catch (e) {
    setSync('err', e.message);
  }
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
  D = M.fromSheet(j.data, D);
  D.sync = { ...sync, rev: j.rev, dirty: false, lastSync: Date.now() };
}

function resolveConflict(remote) {
  sheet('Data berbeza dengan Google Sheet', `
    <p class="small">Data dalam peranti ini dan dalam Google Sheet telah berubah secara berasingan (mungkin dari peranti lain). Pilih versi yang mahu disimpan:</p>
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
  if (!D?.sync.url) return `<span class="sync-chip" id="syncChip" title="Data disimpan dalam peranti sahaja"><i></i>Peranti sahaja</span>`;
  let cls = ui.sync, txt = ui.syncMsg;
  if (ui.sync === 'idle' || ui.sync === 'ok') {
    cls = D.sync.dirty ? 'warn' : 'ok';
    txt = D.sync.dirty ? 'Belum disegerak' : (D.sync.lastSync ? 'Disegerak ' + ago(D.sync.lastSync) : 'Google Sheet');
  }
  return `<button class="sync-chip ${cls}" id="syncChip" data-act="syncNow" title="${esc(ui.syncMsg)}"><i></i>${esc(txt || 'Ralat')}</button>`;
}
function ago(t) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'baru tadi';
  if (s < 3600) return Math.floor(s / 60) + ' min lalu';
  if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
  return Math.floor(s / 86400) + ' hari lalu';
}

// ======================================================================= carta SVG
function donut(segs, size = 132, th = 18, center = '') {
  const r = (size - th) / 2, C = 2 * Math.PI * r;
  const tot = segs.reduce((s, x) => s + Math.max(0, x.value), 0);
  let off = 0;
  const arcs = tot ? segs.map(x => {
    const len = (Math.max(0, x.value) / tot) * C;
    const a = `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${x.color}" stroke-width="${th}" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
    off += len; return a;
  }).join('') : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="var(--surface-2)" stroke-width="${th}"/>${arcs}${center}</svg>`;
}
function ring(score, size = 110) {
  const th = 11, r = (size - th) / 2, C = 2 * Math.PI * r;
  const v = score ?? 0;
  const col = score === null ? 'var(--line)' : v >= 80 ? 'var(--ok)' : v >= 60 ? 'var(--primary)' : v >= 40 ? 'var(--warn)' : 'var(--danger)';
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="var(--surface-2)" stroke-width="${th}"/>
    <circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${col}" stroke-width="${th}" stroke-linecap="round" stroke-dasharray="${(v / 100) * C} ${C}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    <text x="50%" y="48%" text-anchor="middle" dominant-baseline="middle" font-size="28" font-weight="800" fill="var(--ink)" font-family="var(--font)">${score === null ? '–' : v}</text>
    <text x="50%" y="70%" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="var(--font)">/ 100</text></svg>`;
}
function trendChart(months) {
  const W = 340, H = 150, pad = 22, bw = 14;
  const max = Math.max(1, ...months.flatMap(m => [m.income, m.out]));
  const step = (W - pad * 2) / months.length;
  const y = v => H - 22 - (v / max) * (H - 40);
  let g = '';
  months.forEach((m, i) => {
    const x = pad + i * step + step / 2;
    g += `<rect x="${x - bw - 1}" y="${y(m.income)}" width="${bw}" height="${H - 22 - y(m.income)}" rx="4" fill="var(--income)"/>`;
    g += `<rect x="${x + 1}" y="${y(m.out)}" width="${bw}" height="${H - 22 - y(m.out)}" rx="4" fill="var(--wants)"/>`;
    g += `<text x="${x}" y="${H - 6}" text-anchor="middle">${M.monthLabel(m.ym).split(' ')[0]}</text>`;
  });
  return `<svg class="chart-bars" viewBox="0 0 ${W} ${H}"><line x1="${pad}" x2="${W - pad}" y1="${H - 22}" y2="${H - 22}" stroke="var(--line)"/>${g}</svg>`;
}
function spark(points, W = 300, H = 60) {
  if (points.length < 2) return '';
  const max = Math.max(...points), n = points.length - 1;
  const pts = points.map((p, i) => `${(i / n) * W},${H - 4 - (p / max) * (H - 8)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:${H}px;display:block"><polyline points="0,${H} ${pts} ${W},${H}" fill="color-mix(in srgb, var(--savings) 12%, transparent)" stroke="none"/><polyline points="${pts}" fill="none" stroke="var(--savings)" stroke-width="2"/></svg>`;
}
const barCls = p => (p >= 1 ? 'bad' : p >= (D.settings.alertPct || 80) / 100 ? 'warn' : '');
const progress = (p, marker) => `<div class="bar ${barCls(p)}"><span style="width:${Math.min(100, Math.max(0, p * 100))}%"></span>${marker !== undefined ? `<i class="marker" style="left:${Math.min(100, marker * 100)}%"></i>` : ''}</div>`;

// ======================================================================= shell
const NAV = [['home', 'Utama', 'home'], ['tx', 'Transaksi', 'list'], ['budget', 'Bajet', 'pie'], ['wealth', 'Kekayaan', 'gem'], ['more', 'Lagi', 'more']];
function shell() {
  root.innerHTML = `
  <div class="app">
    <aside class="sidebar">
      <div class="brand"><span class="logo">RM</span>${APP_NAME}</div>
      ${NAV.map(([v, l, i]) => `<button data-nav="${v}">${icon(i, 20)}${l}</button>`).join('')}
      <button class="add" data-act="addTx">${icon('plus', 20)}Tambah transaksi</button>
    </aside>
    <main id="view"></main>
    <nav class="tabbar">${NAV.map(([v, l, i]) => `<button data-nav="${v}">${icon(i)}<span>${l}</span></button>`).join('')}</nav>
    <button class="fab" data-act="addTx" aria-label="Tambah transaksi">${icon('plus')}</button>
  </div>`;
}
const MORE_SUB = ['accounts', 'recurring', 'categories', 'export', 'sync', 'security', 'backup'];
function render() {
  if (!D) return;
  if (!$('#view')) shell();
  const v = ui.view;
  $$('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === v || (b.dataset.nav === 'more' && MORE_SUB.includes(v))));
  const fn = VIEWS[v] || VIEWS.home;
  $('#view').innerHTML = fn();
  const after = AFTER[v]; after && after();
}
function go(v) { ui.view = v; render(); window.scrollTo(0, 0); }

const monthSwitch = () => `<div class="month-switch"><button data-act="mPrev" aria-label="Bulan sebelum">${icon('left', 18)}</button><span>${M.monthLabel(ui.month)}</span><button data-act="mNext" aria-label="Bulan seterusnya">${icon('right', 18)}</button></div>`;
const head = (title, sub = '', right = '') => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${right}</div>`;
const subHead = (title, right = '') => `<button class="back" data-nav="${ui.view === 'sync' ? 'backup' : 'more'}">${icon('left', 18)} ${ui.view === 'sync' ? 'Backup & Pulih' : 'Lagi'}</button>${head(title, '', right)}`;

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

// ======================================================================= paparan
const VIEWS = {};
const AFTER = {};

VIEWS.home = () => {
  const ym = ui.month;
  const H = M.health(D, ym);
  const st = H.st;
  const idx = M.indexes(D);
  const bal = M.accountBalances(D);
  const nw = M.netWorth(D, bal);
  const inc = st.income;
  const months = Array.from({ length: 6 }, (_, i) => M.addMonths(ym, i - 5)).map(m => { const s = M.monthStats(D, m); return { ym: m, income: s.income, out: s.expense + s.saving }; });
  const alerts = D.categories.filter(c => c.budget > 0 && !c.archived).map(c => ({ c, spent: st.byCat[c.id] || 0, p: (st.byCat[c.id] || 0) / c.budget }))
    .filter(x => x.p >= (D.settings.alertPct || 80) / 100).sort((a, b) => b.p - a.p);
  const recent = [...D.transactions].sort((a, b) => (b.date + b.createdAt) > (a.date + a.createdAt) ? 1 : -1).slice(0, 6);
  const kpiBadge = (ok, warn) => ok ? '<span class="badge ok">Baik</span>' : warn ? '<span class="badge warn">Sederhana</span>' : '<span class="badge bad">Perlu perhatian</span>';
  const m = H.m;
  const split = [
    { k: 'needs', v: st.needs }, { k: 'wants', v: st.wants }, { k: 'savings', v: st.savingsGroup },
  ];
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  const showInstall = (deferredInstall || isIOS) && !matchMedia('(display-mode: standalone)').matches && !localStorage.getItem('wk_hideInstall');

  return `
  <div class="page-head"><div><div class="sub">${greet()}</div><h1>Ringkasan</h1></div><div class="row">${syncChip()}</div></div>
  <div class="row between" style="margin-bottom:14px">${monthSwitch()}<span class="muted small">${st.count} transaksi</span></div>
  <div class="grid-2">
  <div>
    <section class="hero">
      <div class="label">Aliran Tunai Bersih · ${M.monthLabel(ym, true)}</div>
      <div class="big num">${M.rm(st.net)}</div>
      <div class="hint">Pendapatan − Perbelanjaan ${st.net < 0 ? '· ⚠️ negatif bulan ini' : ''}</div>
      <div class="trio">
        <div><small>Pendapatan</small><b class="num">${M.rm(st.income, 0)}</b></div>
        <div><small>Perbelanjaan</small><b class="num">${M.rm(st.expense, 0)}</b></div>
        <div><small>Simpanan</small><b class="num">${M.rm(st.saving, 0)}</b></div>
      </div>
    </section>
    ${showInstall ? `<div class="install-banner"><div style="font-size:26px">📲</div><div class="grow small"><b>Pasang ${APP_NAME} di telefon</b><br>${deferredInstall ? 'Buka terus dari skrin utama, berfungsi luar talian.' : 'Tekan butang Kongsi ⎋ kemudian “Add to Home Screen”.'}</div>${deferredInstall ? '<button class="btn sm primary" data-act="install">Pasang</button>' : ''}<button class="x" data-act="hideInstall" aria-label="Tutup" style="font-size:18px;color:var(--muted)">×</button></div>` : ''}
    ${!lockable && !localStorage.getItem('wk_hidePin') ? `<div class="install-banner"><div style="font-size:24px">🔒</div><div class="grow small"><b>Lindungi data dengan PIN</b><br>Pilihan — supaya orang lain tak boleh buka app ini.</div><button class="btn sm primary" data-act="setPin">Tetapkan</button><button class="x" data-act="hidePin" aria-label="Tutup" style="font-size:18px;color:var(--muted)">×</button></div>` : ''}
    ${D.gbackup?.key && Date.now() - (D.gbackup.lastAt || 0) > 3 * 864e5 && D.sync.dirty !== undefined ? `<div class="install-banner"><div style="font-size:24px">☁️</div><div class="grow small"><b>Backup terakhir ${D.gbackup.lastAt ? ago(D.gbackup.lastAt) : 'belum dibuat'}</b><br>Tekan untuk backup ke Google Drive.</div><button class="btn sm primary" data-act="gBackup">Backup</button></div>` : ''}
    ${lockable || localStorage.getItem('wk_hidePin') ? (!D.gbackup?.key && G.configured() && D.transactions.length >= 5 && !localStorage.getItem('wk_hideBk') ? `<div class="install-banner"><div style="font-size:24px">☁️</div><div class="grow small"><b>Jangan hilang data</b><br>Hidupkan backup Google — satu tekan, disulitkan.</div><button class="btn sm primary" data-act="gOn">Hidupkan</button><button class="x" data-act="hideBk" aria-label="Tutup" style="font-size:18px;color:var(--muted)">×</button></div>` : '') : ''}
    <div class="kpis">
      <div class="kpi"><div class="k">Kadar Simpanan</div><div class="v num">${M.pct(m.savingsRate)}</div><div class="t">${inc ? kpiBadge(m.savingsRate >= .2, m.savingsRate >= .1) : '<span class="badge mute">Tiada pendapatan</span>'} <span class="muted">≥ 20%</span></div></div>
      <div class="kpi"><div class="k">Nisbah Hutang (DSR)</div><div class="v num">${M.pct(m.dsr)}</div><div class="t">${inc ? kpiBadge(m.dsr <= .3, m.dsr <= .4) : '<span class="badge mute">—</span>'} <span class="muted">≤ 30–40%</span></div></div>
      <div class="kpi"><div class="k">Dana Kecemasan</div><div class="v num">${isFinite(m.emergency) ? m.emergency.toFixed(1) + ' bln' : '—'}</div><div class="t">${isFinite(m.emergency) ? kpiBadge(m.emergency >= 6, m.emergency >= 3) : '<span class="badge mute">—</span>'} <span class="muted">3–6 bln</span></div></div>
      <div class="kpi" data-nav="wealth" style="cursor:pointer"><div class="k">Nilai Bersih</div><div class="v num ${nw.total < 0 ? 'neg' : ''}">${M.rm(nw.total, 0)}</div><div class="t muted">Aset − Hutang</div></div>
    </div>
    <section class="card">
      <h2>Skor Kesihatan Kewangan <span class="badge ${H.total === null ? 'mute' : H.total >= 60 ? 'ok' : H.total >= 40 ? 'warn' : 'bad'}">${H.grade}</span></h2>
      <div class="row" style="gap:16px;align-items:flex-start">
        ${ring(H.total)}
        <div class="grow">${H.parts.map(p => `<div style="margin-bottom:8px"><div class="row between tiny"><span>${p.label} <span class="muted">${p.target}</span></span><b>${p.score}/${p.max}</b></div><div class="bar ${p.score >= p.max * .7 ? '' : p.score > 0 ? 'warn' : 'bad'}"><span style="width:${(p.score / p.max) * 100}%"></span></div></div>`).join('')}</div>
      </div>
      ${H.total === null ? '<p class="small muted" style="margin:6px 0 0">Rekod pendapatan bulan ini untuk mengira skor.</p>' : ''}
    </section>
  </div>
  <div>
    <section class="card">
      <h2>Kaedah 50/30/20 <a class="link" data-nav="budget">Bajet →</a></h2>
      <div class="donut-wrap">
        ${donut(split.map(x => ({ value: x.v, color: M.GROUPS[x.k].color })), 120, 18, `<text x="50%" y="47%" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="var(--font)">Diguna</text><text x="50%" y="60%" text-anchor="middle" font-size="15" font-weight="800" fill="var(--ink)" font-family="var(--font)">${inc ? Math.round(((st.needs + st.wants + st.savingsGroup) / inc) * 100) + '%' : '—'}</text>`)}
        <div class="legend">${split.map(x => {
          const p = inc ? x.v / inc : 0, t = M.GROUPS[x.k].target;
          const bad = x.k === 'savings' ? p < t : p > t;
          return `<div class="lg"><span class="dot" style="background:${M.GROUPS[x.k].color}"></span><span class="small">${M.GROUPS[x.k].label}<br><span class="muted tiny num">${M.rm(x.v, 0)}</span></span><span class="small num" style="text-align:right"><b class="${inc && bad ? 'neg' : ''}">${inc ? Math.round(p * 100) : 0}%</b><br><span class="muted tiny">sasaran ${t * 100}%</span></span></div>`;
        }).join('')}</div>
      </div>
    </section>
    ${alerts.length ? `<section class="card"><h2>⚠️ Amaran Bajet</h2>${alerts.slice(0, 5).map(a => `<div style="margin-bottom:10px"><div class="row between small"><span>${a.c.icon} ${esc(a.c.name)}</span><span class="num"><b>${M.rm(a.spent, 0)}</b> / ${M.rm(a.c.budget, 0)}</span></div>${progress(a.p)}</div>`).join('')}</section>` : ''}
    <section class="card">
      <h2>Baki Akaun <a class="link" data-nav="accounts">Urus →</a></h2>
      <div class="acc-strip">${D.accounts.filter(a => !a.archived).map(a => `<button class="acc-card" style="--c:${esc(a.color || '#0E7C5A')}" data-act="reconcile" data-id="${a.id}"><div class="n ellipsis">${esc(a.name)}</div><div class="b num ${bal[a.id] < 0 ? 'neg' : ''}">${M.rm(bal[a.id])}</div><div class="tiny muted">${M.ACC_TYPES[a.type] || ''}</div></button>`).join('')}</div>
    </section>
  </div>
  </div>
  <div class="grid-2">
    <section class="card"><h2>Trend 6 Bulan <span class="tiny muted"><span style="color:var(--income)">■</span> Masuk <span style="color:var(--wants)">■</span> Keluar</span></h2>${trendChart(months)}</section>
    <section class="card"><h2>Transaksi Terkini <a class="link" data-nav="tx">Semua →</a></h2>
      ${recent.length ? `<div class="list">${recent.map(t => txRow(t, idx)).join('')}</div>` : `<div class="empty"><div class="big">🧾</div>Belum ada transaksi.<br><button class="btn sm primary" style="margin-top:10px" data-act="addTx">+ Tambah yang pertama</button></div>`}
    </section>
  </div>`;
};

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
  ${head('Transaksi', '', monthSwitch())}
  <input class="input" id="txSearch" placeholder="🔍  Cari catatan, kategori, akaun…" value="${esc(f.q)}" style="margin-bottom:10px">
  <div class="chips" style="margin-bottom:8px">${types.map(([v, l]) => `<button class="chip ${f.type === v ? 'on' : ''}" data-act="fType" data-v="${v}">${l}</button>`).join('')}</div>
  <div class="two" style="margin-bottom:6px">
    <select class="input" id="fAcc">${opt(D.accounts.map(a => [a.id, a.name]), f.acc, 'Semua akaun')}</select>
    <select class="input" id="fCat">${opt(D.categories.filter(c => !c.system).map(c => [c.id, c.icon + ' ' + c.name]), f.cat, 'Semua kategori')}</select>
  </div>
  <div class="row between small" style="padding:8px 2px"><span class="muted">${list.length} transaksi</span><span class="num"><span class="pos">+${M.rm(inSum, 0)}</span> · <span class="neg">-${M.rm(outSum, 0)}</span></span></div>
  ${list.length ? Object.entries(groups).map(([d, ts]) => {
    const net = ts.reduce((s, t) => s + (t.type === 'income' ? +t.amount : t.type === 'expense' || t.type === 'saving' ? -t.amount : 0), 0);
    return `<div class="day-head"><span>${M.fmtDateLong(d)}</span><span class="num">${net ? M.rm(net) : ''}</span></div><div class="card" style="margin-top:0;padding:4px 18px"><div class="list">${ts.map(t => txRow(t, idx)).join('')}</div></div>`;
  }).join('') : `<div class="card empty"><div class="big">🔍</div>Tiada transaksi untuk ${M.monthLabel(ui.month)}${f.q || f.type || f.acc || f.cat ? ' dengan penapis ini' : ''}.</div>`}`;
};
AFTER.tx = () => {
  const s = $('#txSearch');
  s.oninput = () => { ui.f.q = s.value; const pos = s.selectionStart; render(); const n = $('#txSearch'); n.focus(); n.setSelectionRange(pos, pos); };
  $('#fAcc').onchange = e => { ui.f.acc = e.target.value; render(); };
  $('#fCat').onchange = e => { ui.f.cat = e.target.value; render(); };
};

VIEWS.budget = () => {
  const st = M.monthStats(D, ui.month);
  const inc = st.income || D.settings.monthlyIncome || 0;
  const groups = ['needs', 'wants', 'savings'];
  const totalBudget = D.categories.filter(c => c.type !== 'income' && !c.system && !c.archived).reduce((s, c) => s + (+c.budget || 0), 0);
  const totalSpent = st.expense + st.saving;
  return `
  ${head('Bajet', '', monthSwitch())}
  <section class="card" style="margin-top:0">
    <div class="row between"><div><div class="muted small">Dibelanja / Bajet</div><div style="font-size:24px;font-weight:800" class="num">${M.rm(totalSpent, 0)} <span class="muted" style="font-size:15px">/ ${M.rm(totalBudget, 0)}</span></div></div>
    <button class="btn sm" data-act="incomeSet">Pendapatan: ${inc ? M.rm(inc, 0) : 'Tetapkan'}</button></div>
    <div style="margin-top:10px">${progress(totalBudget ? totalSpent / totalBudget : 0)}</div>
    ${inc ? `<div class="two" style="grid-template-columns:repeat(3,1fr);margin-top:14px">${groups.map(g => {
      const used = g === 'needs' ? st.needs : g === 'wants' ? st.wants : st.savingsGroup;
      const tgt = inc * M.GROUPS[g].target;
      return `<div class="kpi" style="box-shadow:none;background:var(--surface-2);padding:10px"><div class="k" style="color:${M.GROUPS[g].color}">${M.GROUPS[g].label} ${M.GROUPS[g].target * 100}%</div><div class="num" style="font-weight:800">${M.rm(used, 0)}</div><div class="tiny muted num">cadangan ${M.rm(tgt, 0)}</div></div>`;
    }).join('')}</div>` : '<p class="small muted">Tetapkan anggaran pendapatan bersih bulanan untuk cadangan 50/30/20.</p>'}
  </section>
  ${groups.map(g => {
    const cats = D.categories.filter(c => c.group === g && c.type !== 'income' && !c.archived && !c.system);
    const gb = cats.reduce((s, c) => s + (+c.budget || 0), 0);
    const gs = cats.reduce((s, c) => s + (st.byCat[c.id] || 0), 0);
    return `<section class="card"><h2><span><span class="dot" style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${M.GROUPS[g].color};margin-right:6px"></span>${M.GROUPS[g].label}</span><span class="small muted num">${M.rm(gs, 0)} / ${M.rm(gb, 0)}</span></h2>
      ${cats.map(c => {
        const sp = st.byCat[c.id] || 0, p = c.budget ? sp / c.budget : 0;
        return `<button class="item" style="padding:9px 0;display:block" data-act="editBudget" data-id="${c.id}">
          <div class="row between small" style="margin-bottom:6px"><span>${c.icon} ${esc(c.name)}</span><span class="num">${c.budget ? `<b>${M.rm(sp, 0)}</b> / ${M.rm(c.budget, 0)}` : `<b>${M.rm(sp, 0)}</b> <span class="muted">· tiada bajet</span>`}</span></div>
          ${c.budget ? progress(p) : ''}
          ${c.budget && p >= 1 ? `<div class="tiny neg" style="margin-top:4px">Melebihi bajet ${M.rm(sp - c.budget, 0)}</div>` : c.budget && p >= (D.settings.alertPct / 100) ? `<div class="tiny" style="color:var(--warn);margin-top:4px">${Math.round(p * 100)}% digunakan · baki ${M.rm(c.budget - sp, 0)}</div>` : ''}
        </button>`;
      }).join('')}
    </section>`;
  }).join('')}
  <p class="small muted" style="text-align:center">Bar bertukar <span style="color:var(--warn)">kuning</span> pada ${D.settings.alertPct}% dan <span class="neg">merah</span> apabila melepasi bajet.</p>`;
};

VIEWS.wealth = () => {
  const bal = M.accountBalances(D);
  const nw = M.netWorth(D, bal);
  return `
  ${head('Kekayaan', 'Matlamat, hutang & nilai bersih')}
  <section class="hero">
    <div class="label">Nilai Bersih (Net Worth)</div>
    <div class="big num">${M.rm(nw.total)}</div>
    <div class="hint">(Baki akaun + Aset) − Hutang</div>
    <div class="trio"><div><small>Akaun</small><b class="num">${M.rm(nw.accounts, 0)}</b></div><div><small>Aset</small><b class="num">${M.rm(nw.assets, 0)}</b></div><div><small>Hutang</small><b class="num">-${M.rm(nw.debts, 0)}</b></div></div>
  </section>
  <div class="grid-2">
  <section class="card"><h2>🎯 Matlamat Simpanan <button class="link" data-act="editGoal">+ Tambah</button></h2>
    ${D.goals.length ? D.goals.map(g => {
      const saved = M.goalSaved(D, g), p = g.target ? saved / g.target : 0;
      let need = '';
      if (g.deadline && p < 1) {
        const months = Math.max(1, (new Date(g.deadline) - new Date()) / (864e5 * 30.44));
        need = `Perlu ${M.rm((g.target - saved) / months, 0)}/bulan hingga ${M.fmtDate(g.deadline)}`;
      }
      return `<div style="padding:10px 0;border-bottom:1px solid var(--line)">
        <div class="row between"><button class="row" data-act="editGoal" data-id="${g.id}" style="text-align:left"><span class="ico">${esc(g.icon || '🎯')}</span><span><b>${esc(g.name)}</b><br><span class="small muted num">${M.rm(saved, 0)} / ${M.rm(g.target, 0)}</span></span></button>
        <span class="badge ${p >= 1 ? 'ok' : 'mute'}">${Math.round(p * 100)}%</span></div>
        <div class="bar" style="margin:8px 0 6px"><span style="width:${Math.min(100, p * 100)}%;background:var(--savings)"></span></div>
        <div class="row between tiny"><span class="muted">${p >= 1 ? '✅ Tercapai!' : need}</span><button class="btn sm" data-act="goalAdd" data-id="${g.id}">+ Simpan</button></div>
      </div>`;
    }).join('') : `<div class="empty small">Cth: Tabung Kecemasan (6 bulan belanja), Cukai Jalan & Insurans, Raya, Deposit Rumah.</div>`}
  </section>
  <section class="card"><h2>💳 Penjejak Hutang <button class="link" data-act="editDebt">+ Tambah</button></h2>
    ${D.debts.length ? D.debts.map(d => {
      const b = M.debtBalance(D, d), p = d.startBalance ? 1 - b / d.startBalance : 0;
      const po = M.payoff(b, +d.monthly, +d.rate);
      const end = isFinite(po.months) ? M.monthLabel(M.addMonths(M.curMonth(), po.months)) : '—';
      return `<div style="padding:10px 0;border-bottom:1px solid var(--line)">
        <div class="row between"><button class="row" data-act="editDebt" data-id="${d.id}" style="text-align:left"><span class="ico">💳</span><span><b>${esc(d.name)}</b><br><span class="small muted">${esc(d.kind || '')} · ${M.rm(d.monthly, 0)}/bln${d.rate ? ` · ${d.rate}%` : ''}</span></span></button>
        <span class="num" style="font-weight:800">${M.rm(b, 0)}</span></div>
        <div class="bar" style="margin:8px 0 6px"><span style="width:${Math.min(100, p * 100)}%"></span></div>
        <div class="row between tiny"><span class="muted">${b <= 0 ? '🎉 Selesai!' : `${Math.round(p * 100)}% dibayar · bebas hutang ${end}${po.interest ? ` · faedah ~${M.rm(po.interest, 0)}` : ''}`}</span><button class="btn sm" data-act="debtPay" data-id="${d.id}">Bayar</button></div>
        ${b > 0 && po.points.length > 2 ? `<div style="margin-top:6px">${spark(po.points)}<div class="row between tiny muted"><span>Sekarang</span><span>Jadual susut baki</span><span>${end}</span></div></div>` : ''}
      </div>`;
    }).join('') : `<div class="empty small">Rekod PTPTN, kad kredit, pinjaman peribadi & kereta untuk lihat baki susut setiap bulan.</div>`}
  </section>
  </div>
  <section class="card"><h2>🏠 Aset Lain <button class="link" data-act="editAsset">+ Tambah</button></h2>
    ${D.assets.length ? `<div class="list">${D.assets.map(a => `<button class="item" data-act="editAsset" data-id="${a.id}"><div class="ico">${{ Hartanah: '🏠', Kenderaan: '🚗', Pelaburan: '📈', Emas: '🪙', KWSP: '🏦' }[a.kind] || '📦'}</div><div class="grow"><div class="t1">${esc(a.name)}</div><div class="t2">${esc(a.kind)}${a.updated ? ' · ' + M.fmtDate(a.updated) : ''}</div></div><div class="amt num">${M.rm(a.value, 0)}</div></button>`).join('')}</div>`
      : `<div class="empty small">Hartanah, KWSP, emas fizikal, kenderaan — nilai anggaran semasa.</div>`}
    <p class="tiny muted" style="margin:10px 0 0">Baki akaun bank, e-dompet & pelaburan dikira automatik daripada tab Akaun. Kad kredit: rekod sama ada sebagai akaun ATAU hutang, bukan kedua-duanya.</p>
  </section>`;
};

VIEWS.more = () => {
  const items = [
    ['accounts', '🏦', 'Akaun & Baki', 'Multi-wallet, semak baki sebenar'],
    ['recurring', '🔄', 'Transaksi Berulang', 'Gaji, sewa, ansuran, langganan'],
    ['categories', '🏷️', 'Kategori', 'Kumpulan 50/30/20 & ikon'],
    ['export', '📤', 'Laporan & Sandaran', 'CSV/Excel, PDF (LHDN), backup'],
    ['backup', '☁️', 'Backup & Pulih', D.gbackup?.key ? 'Google Drive · ' + (D.gbackup.lastAt ? ago(D.gbackup.lastAt) : 'belum') : 'Lindungi data jika telefon hilang'],
    ['security', '🔒', 'Keselamatan', 'Kata laluan, PIN, kunci automatik'],
  ];
  return `${head('Lagi')}
  <section class="card menu" style="margin-top:0"><div class="list">${items.map(([v, i, t, s]) => `<button class="item" data-nav="${v}"><div class="ico">${i}</div><div class="grow"><div class="t1">${t}</div><div class="t2">${s}</div></div><span class="chev">${icon('right', 18)}</span></button>`).join('')}</div></section>
  ${deferredInstall ? `<button class="btn block primary" style="margin-top:16px" data-act="install">📲 Pasang app di peranti ini</button>` : ''}
  <button class="btn block" style="margin-top:16px" data-act="lockNow">🔒 ${lockable ? 'Kunci sekarang' : 'Tetapkan PIN untuk kunci app'}</button>
  <p class="tiny muted" style="text-align:center;margin-top:18px">${APP_NAME} v1 · data disulitkan AES-256 dalam peranti · <a href="privasi.html" target="_blank">Privasi & Terma</a></p>`;
};

VIEWS.accounts = () => {
  const bal = M.accountBalances(D);
  const total = D.accounts.filter(a => !a.archived).reduce((s, a) => s + (bal[a.id] || 0), 0);
  return `${subHead('Akaun & Baki', `<button class="btn sm primary" data-act="editAcc">+ Akaun</button>`)}
  <section class="card" style="margin-top:0"><div class="muted small">Jumlah semua akaun</div><div class="num" style="font-size:26px;font-weight:800">${M.rm(total)}</div>
  <p class="tiny muted" style="margin:6px 0 0">Tekan “Semak” dan masukkan baki sebenar dari app bank / e-dompet. Jika berbeza, ${APP_NAME} boleh buat pelarasan automatik.</p></section>
  ${Object.entries(M.ACC_TYPES).map(([t, label]) => {
    const accs = D.accounts.filter(a => a.type === t && !a.archived);
    if (!accs.length) return '';
    return `<section class="card"><h2>${label}</h2><div class="list">${accs.map(a => `
      <div class="item"><div class="ico" style="background:${esc(a.color)}22;color:${esc(a.color)};font-weight:800">${esc(a.name.slice(0, 2).toUpperCase())}</div>
      <button class="grow" style="text-align:left" data-act="editAcc" data-id="${a.id}"><div class="t1">${esc(a.name)}</div><div class="t2">Pembukaan ${M.rm(a.opening)}</div></button>
      <div class="amt num ${bal[a.id] < 0 ? 'neg' : ''}">${M.rm(bal[a.id])}</div>
      <button class="btn sm" data-act="reconcile" data-id="${a.id}">Semak</button></div>`).join('')}</div></section>`;
  }).join('')}
  ${D.accounts.some(a => a.archived) ? `<p class="small muted">Diarkib: ${D.accounts.filter(a => a.archived).map(a => `<a href="#" data-act="editAcc" data-id="${a.id}">${esc(a.name)}</a>`).join(', ')}</p>` : ''}`;
};

VIEWS.recurring = () => {
  const idx = M.indexes(D);
  return `${subHead('Transaksi Berulang', `<button class="btn sm primary" data-act="editRec">+ Tambah</button>`)}
  <div class="info-box">Transaksi berulang dijana automatik pada hari yang ditetapkan setiap bulan apabila app dibuka. Tidak perlu taip gaji, sewa atau Netflix setiap bulan.</div>
  <section class="card">${D.recurring.length ? `<div class="list">${D.recurring.map(r => `
    <button class="item" data-act="editRec" data-id="${r.id}"><div class="ico">${idx.cat[r.categoryId]?.icon || (r.type === 'transfer' ? '🔁' : '🔄')}</div>
    <div class="grow"><div class="t1">${esc(r.name)} ${r.active ? '' : '<span class="badge mute">Henti</span>'}</div><div class="t2">Setiap ${r.day} hb · ${esc(idx.acc[r.accountId]?.name || '')}${r.lastRun ? ' · terakhir ' + M.monthLabel(r.lastRun) : ''}</div></div>
    <div class="amt num ${r.type === 'income' ? 'pos' : ''}">${r.type === 'income' ? '+' : '-'}${M.rm(r.amount)}</div></button>`).join('')}</div>`
    : '<div class="empty"><div class="big">🔄</div>Belum ada. Cth: Gaji (25 hb), Sewa (1 hb), Ansuran Kereta (5 hb), Spotify (12 hb).</div>'}</section>`;
};

VIEWS.categories = () => {
  const groups = [['income', 'Pendapatan'], ['needs', 'Keperluan (50%)'], ['wants', 'Kehendak (30%)'], ['savings', 'Simpanan & Hutang (20%)']];
  return `${subHead('Kategori', `<button class="btn sm primary" data-act="editCat">+ Kategori</button>`)}
  ${groups.map(([g, l]) => `<section class="card"><h2>${l}</h2><div class="list">${D.categories.filter(c => c.group === g && !c.system).map(c => `
    <button class="item" data-act="editCat" data-id="${c.id}"><div class="ico">${esc(c.icon)}</div><div class="grow"><div class="t1">${esc(c.name)} ${c.archived ? '<span class="badge mute">Diarkib</span>' : ''}</div><div class="t2">${c.type === 'saving' ? 'Simpanan/Pelaburan' : c.type === 'income' ? 'Pendapatan' : 'Perbelanjaan'}${c.invest ? ' · dikira pelaburan' : ''}</div></div>${c.budget ? `<div class="amt num small">${M.rm(c.budget, 0)}</div>` : ''}</button>`).join('')}</div></section>`).join('')}`;
};

VIEWS.export = () => `${subHead('Laporan & Sandaran')}
  <section class="card" style="margin-top:0"><h2>📊 Eksport CSV (Excel / Google Sheets)</h2>
    <div class="two"><button class="btn" data-act="csv" data-p="month">Bulan ${M.monthLabel(ui.month)}</button><button class="btn" data-act="csv" data-p="year">Tahun ${ui.month.slice(0, 4)}</button></div>
    <button class="btn block" style="margin-top:10px" data-act="csv" data-p="all">Semua transaksi</button></section>
  <section class="card"><h2>🧾 Laporan PDF</h2><p class="small muted" style="margin-top:0">Ringkasan pendapatan, perbelanjaan ikut kategori, simpanan, hutang & nilai bersih. Sesuai untuk semakan cukai LHDN. Pilih “Simpan sebagai PDF” dalam tetingkap cetak.</p>
    <div class="two"><button class="btn" data-act="report" data-p="month">Bulanan</button><button class="btn" data-act="report" data-p="year">Tahunan ${ui.month.slice(0, 4)}</button></div></section>
  <section class="card"><h2>💾 Sandaran</h2><p class="small muted" style="margin-top:0">Fail sandaran mengandungi semua data (tidak disulitkan). Simpan di tempat selamat.</p>
    <div class="two"><button class="btn" data-act="backup">Muat turun sandaran</button><label class="btn" style="cursor:pointer">Pulihkan…<input type="file" accept="application/json,.json" id="restoreFile" hidden></label></div></section>`;
AFTER.export = () => { $('#restoreFile').onchange = restoreBackup; };

VIEWS.backup = () => {
  const gb = D.gbackup;
  return `${subHead('Backup & Pulih')}
  <div class="info-box">Data WangKu disimpan dalam telefon ini sahaja. Hidupkan backup supaya data tidak hilang jika telefon rosak, hilang atau ditukar.</div>
  <section class="card"><h2>☁️ Backup Google Drive ${gb?.key ? '<span class="badge ok">Aktif</span>' : ''}</h2>
    ${!G.configured() ? '<p class="small muted" style="margin:0">Akan datang. Buat sementara, guna fail sandaran di bawah.</p>'
    : gb?.key ? `<p class="small" style="margin-top:0">Akaun: <b>${esc(gb.email || '-')}</b><br>Backup terakhir: <b>${gb.lastAt ? new Date(gb.lastAt).toLocaleString('ms-MY') : 'belum'}</b></p>
      <p class="tiny muted">Disulitkan dengan kata laluan backup anda sebelum dihantar. Backup dibuat automatik selepas setiap perubahan semasa app dibuka.</p>
      <div class="two"><button class="btn primary" data-act="gBackup">Backup sekarang</button><button class="btn danger" data-act="gOff">Matikan</button></div>`
    : `<p class="small muted" style="margin-top:0">Satu tekan dengan akaun Google anda. Fail backup disimpan dalam folder tersembunyi Google Drive anda sendiri dan disulitkan — tiada sesiapa lain boleh membacanya.</p>
      <button class="btn block primary" data-act="gOn">🔐 Hidupkan backup dengan Google</button>`}
  </section>
  <section class="card"><h2>💾 Fail sandaran</h2><p class="small muted" style="margin-top:0">Simpan salinan data sebagai fail (tidak disulitkan) — contohnya dalam Drive atau e-mel sendiri.</p>
    <div class="two"><button class="btn" data-act="backup">Muat turun</button><label class="btn" style="cursor:pointer">Pulihkan…<input type="file" accept="application/json,.json" id="restoreFile2" hidden></label></div></section>
  <section class="card"><h2>⚙️ Lanjutan</h2><button class="item" data-nav="sync" style="padding:6px 0"><div class="ico">📗</div><div class="grow"><div class="t1">Google Sheet sendiri</div><div class="t2">${D.sync.url ? 'Disambung · ' + esc(D.sync.email) : 'Untuk pengguna mahir: data boleh dilihat dalam Sheet'}</div></div><span class="chev">${icon('right', 18)}</span></button></section>`;
};
AFTER.backup = () => { $('#restoreFile2').onchange = restoreBackup; };

VIEWS.sync = () => `${subHead('Google Sheet')}
  <section class="card" style="margin-top:0">
    <div class="row between"><b>Status</b>${syncChip()}</div>
    <p class="small muted">${D.sync.url ? 'Data anda disalin ke Google Sheet milik anda sendiri. Hanya e-mel & kata laluan yang didaftarkan boleh membaca atau menulis.' : '<b>Pilihan sahaja.</b> App sudah berfungsi sepenuhnya dalam telefon ini. Sambung Google Sheet jika mahu salinan data di awan, lihat data dalam Sheet, atau guna di lebih dari satu peranti.'}</p>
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
      <li>Menu <b>Extensions → Apps Script</b>, padam kod sedia ada, kemudian tampal kod ini: <button class="btn sm primary" type="button" data-act="copyCode">📋 Salin kod</button></li>
      <li><b>Deploy → New deployment → Web app</b>. Execute as: <b>Me</b>, Who has access: <b>Anyone</b>. Benarkan akses.</li>
      <li>Salin URL Web App (berakhir <code>/exec</code>) dan tampal di atas.</li>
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
  <section class="card" style="margin-top:0"><h2>🔐 Perlindungan aktif</h2>
    <ul class="small" style="padding-left:18px;margin:0">
      <li>Semua data dalam peranti disulitkan <b>AES-256-GCM</b>${lockable ? '; kunci dibuka hanya dengan PIN/kata laluan anda' : '. Tetapkan PIN supaya hanya anda boleh membukanya'}.</li>
      <li>Kata laluan tidak pernah dihantar. Pelayan hanya menerima kunci terbitan PBKDF2 & menyimpan hash bergaram.</li>
      <li>${lockable ? `App terkunci automatik selepas ${D.settings.autoLockMin} minit tidak aktif.` : 'Kunci automatik aktif selepas PIN ditetapkan.'}</li>
      <li>Log masuk gagal 5 kali = disekat 15 minit (pelayan) · PIN salah 5 kali = PIN dipadam.</li>
    </ul></section>
  <section class="card"><h2>PIN pantas</h2><p class="small muted" style="margin-top:0">App akan minta PIN 6 digit setiap kali dibuka.</p>
    <div id="pinState"></div></section>
  <section class="card"><h2>Kunci automatik</h2>
    <select class="input" id="autoLock">${opt([[1, '1 minit'], [3, '3 minit'], [5, '5 minit'], [15, '15 minit'], [60, '1 jam']], D.settings.autoLockMin)}</select></section>
  <section class="card"><h2>Amaran bajet</h2>
    <label class="f"><span>Beri amaran apabila kategori mencapai</span><select class="input" id="alertPct">${opt([[70, '70%'], [80, '80%'], [90, '90%']], D.settings.alertPct)}</select></label>
    <button class="btn block" data-act="notifPerm">🔔 ${'Notification' in window && Notification.permission === 'granted' ? 'Notifikasi diaktifkan' : 'Aktifkan notifikasi telefon'}</button></section>
  <section class="card"><h2>Profil</h2><label class="f"><span>Nama panggilan</span><input class="input" id="nick" value="${esc(D.settings.name)}"></label></section>
  <section class="card" id="pwCard"><h2>Tukar kata laluan</h2>
    <form id="pwForm"><label class="f"><span>Kata laluan semasa</span><input class="input" type="password" name="old" autocomplete="current-password" required></label>
    <label class="f"><span>Kata laluan baharu (min 8 aksara)</span><input class="input" type="password" name="pw" minlength="8" autocomplete="new-password" required></label>
    <label class="f"><span>Sahkan kata laluan baharu</span><input class="input" type="password" name="pw2" autocomplete="new-password" required></label>
    <button class="btn block primary">Tukar kata laluan</button></form></section>
  <section class="card"><h2>Zon bahaya</h2><button class="btn block danger" data-act="wipe">Padam semua data dari peranti ini</button>
  <p class="tiny muted">${D.sync.token ? 'Data dalam Google Sheet tidak terjejas. Anda boleh log masuk semula untuk memulihkannya.' : '⚠️ Data tidak disegerak ke Google Sheet — muat turun sandaran dahulu.'}</p></section>`;
AFTER.security = async () => {
  const has = await V.hasPin();
  $('#pinState').innerHTML = has
    ? `<div class="two"><button class="btn" data-act="setPin">Tukar PIN</button><button class="btn danger" data-act="removePin">Buang PIN</button></div>`
    : `<button class="btn block primary" data-act="setPin">Tetapkan PIN</button>`;
  $('#autoLock').onchange = async e => { D.settings.autoLockMin = +e.target.value; await commit('Disimpan'); };
  $('#alertPct').onchange = async e => { D.settings.alertPct = +e.target.value; await commit('Disimpan'); };
  $('#nick').onchange = async e => { D.settings.name = e.target.value.trim(); await commit('Disimpan'); };
  $('#pwForm').onsubmit = changePasswordFlow;
  if (!(await V.hasPassword())) $('#pwCard').innerHTML = '<h2>Kata laluan</h2><p class="small muted" style="margin:0">Kata laluan & e-mel diperlukan hanya jika anda sambungkan Google Sheet (Lagi → Google Sheet).</p>';
};

// ======================================================================= borang transaksi
function txForm(t = {}, preset = {}) {
  const isNew = !t.id;
  const x = { type: 'expense', date: M.todayISO(), amount: '', categoryId: '', accountId: D.accounts.find(a => !a.archived)?.id || '', toAccountId: '', note: '', goalId: '', debtId: '', ...t, ...preset };
  if (x.type === 'adjust') return reconcile(D.accounts.find(a => a.id === x.accountId), t);
  const accOpts = D.accounts.filter(a => !a.archived || a.id === x.accountId || a.id === x.toAccountId).map(a => [a.id, a.name]);
  const body = `
  <form id="txF" autocomplete="off">
    ${isNew ? `<div class="quick"><span>⚡</span><input id="qIn" placeholder="Taip pantas: Makan RM15 TnG" aria-label="Input pantas"><button type="button" class="btn sm primary" id="qGo">Isi</button></div>` : ''}
    <div class="seg" id="tSeg">${[['expense', 'Belanja'], ['income', 'Pendapatan'], ['saving', 'Simpanan'], ['transfer', 'Pindahan']].map(([v, l]) => `<button type="button" data-v="${v}" class="${x.type === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <input type="hidden" name="type" value="${x.type}">
    <label class="f amount-wrap"><span class="cur">RM</span><input class="input amount num" name="amount" inputmode="decimal" placeholder="0.00" value="${x.amount ? M.r2(x.amount) : ''}" required></label>
    <div class="two"><label class="f"><span>Tarikh</span><input class="input" type="date" name="date" value="${x.date}" required></label>
    <label class="f" data-show="expense income saving"><span>Kategori</span><select class="input" name="categoryId" id="catSel"></select></label></div>
    <div class="two"><label class="f"><span id="accLbl">Akaun / Kaedah bayaran</span><select class="input" name="accountId" required>${opt(accOpts, x.accountId)}</select></label>
    <label class="f" data-show="transfer saving"><span>Ke akaun <span class="muted" data-show="saving">(pilihan)</span></span><select class="input" name="toAccountId">${opt(accOpts, x.toAccountId, '—')}</select></label></div>
    ${D.goals.length ? `<label class="f" data-show="saving"><span>Masuk ke matlamat</span><select class="input" name="goalId">${opt(D.goals.map(g => [g.id, (g.icon || '🎯') + ' ' + g.name]), x.goalId, '— Tiada —')}</select></label>` : ''}
    ${D.debts.length ? `<label class="f" data-show="expense"><span>Bayaran untuk hutang</span><select class="input" name="debtId">${opt(D.debts.map(d => [d.id, d.name]), x.debtId, '— Bukan bayaran hutang —')}</select></label>` : ''}
    <label class="f"><span>Catatan</span><input class="input" name="note" value="${esc(x.note)}" placeholder="cth: Makan tengah hari" maxlength="120"></label>
    <div class="row" style="margin-bottom:12px"><label class="btn sm" style="cursor:pointer">📷 ${t.hasReceipt ? 'Tukar resit' : 'Lampir resit'}<input type="file" accept="image/*" capture="environment" id="rcpt" hidden></label><span id="rcptPrev" class="row"></span></div>
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="txDel">Padam</button>'}<button class="btn primary">${isNew ? 'Simpan' : 'Kemas kini'}</button></div>
  </form>`;
  sheet(isNew ? 'Transaksi baharu' : 'Edit transaksi', body, async s => {
    const f = $('#txF', s);
    let receiptBlob = null;
    const setType = type => {
      f.type.value = type;
      $$('#tSeg button', s).forEach(b => b.classList.toggle('on', b.dataset.v === type));
      $$('[data-show]', s).forEach(el => el.classList.toggle('hidden', !el.dataset.show.split(' ').includes(type)));
      const want = type === 'saving' ? 'saving' : type;
      const cats = D.categories.filter(c => c.type === want && !c.system && (!c.archived || c.id === x.categoryId));
      const cur = f.categoryId.value || x.categoryId;
      $('#catSel', s).innerHTML = opt(cats.map(c => [c.id, c.icon + ' ' + c.name]), cats.some(c => c.id === cur) ? cur : '', 'Pilih kategori');
      $('#accLbl', s).textContent = type === 'transfer' || type === 'saving' ? 'Dari akaun' : type === 'income' ? 'Masuk ke akaun' : 'Akaun / Kaedah bayaran';
    };
    setType(x.type);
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
      };
      $('#qGo', s).onclick = apply;
      q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); apply(); if (f.amount.value && (f.categoryId.value || f.type.value === 'transfer')) f.requestSubmit(); } };
      if (!preset.type && !preset.goalId && !preset.debtId) setTimeout(() => q.focus(), 250);
    }
    if (!isNew) $('#txDel', s).onclick = async () => {
      if (!(await confirmBox('Padam transaksi ini?', 'Padam'))) return;
      D.transactions = D.transactions.filter(y => y.id !== t.id);
      if (t.hasReceipt) V.deleteReceipt(t.id);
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
      await commit(isNew ? 'Transaksi disimpan ✓' : 'Dikemas kini ✓');
      if (before !== null) checkBudgetAlert(rec.categoryId, rec.date, before);
    };
  });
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
    <div class="info-box">Baki dalam ${APP_NAME}: <b class="num">${M.rm(cur)}</b><br><span class="tiny">Buka app bank/e-dompet anda dan masukkan baki sebenar.</span></div>
    <form id="rcF"><label class="f amount-wrap"><span class="cur">RM</span><input class="input amount num" name="actual" inputmode="decimal" placeholder="${M.r2(cur).toFixed(2)}" required></label>
    <div id="rcDiff" class="small" style="margin-bottom:12px"></div>
    <div class="actions">${existing ? '<button type="button" class="btn danger" id="rcDel">Padam pelarasan</button>' : ''}<button class="btn primary">Buat pelarasan</button></div></form>`, s => {
    const f = $('#rcF', s);
    f.actual.oninput = () => {
      const d = num(f.actual.value) - cur;
      $('#rcDiff', s).innerHTML = Math.abs(d) < 0.005 ? '✅ Baki sepadan. Tiada pelarasan diperlukan.' : `Beza: <b class="${d < 0 ? 'neg' : 'pos'} num">${d > 0 ? '+' : ''}${M.rm(d)}</b> — ${d < 0 ? 'mungkin ada perbelanjaan yang belum direkod.' : 'mungkin ada pendapatan yang belum direkod.'}`;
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
    <label class="f"><span>Warna</span><input class="input" type="color" name="color" value="${esc(a.color || '#0E7C5A')}" style="height:48px;padding:4px"></label></div>
    <label class="f"><span>Baki pembukaan (RM)</span><input class="input num" name="opening" inputmode="decimal" value="${a.opening ?? ''}" placeholder="0.00"></label>
    <p class="tiny muted" style="margin-top:-6px">Kad kredit: masukkan baki terhutang sebagai nilai negatif (cth -1200).</p>
    ${isNew ? '' : `<label class="check"><input type="checkbox" name="archived" ${a.archived ? 'checked' : ''}> Arkib (sembunyi) akaun ini</label>`}
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="aDel">Padam</button>'}<button class="btn primary">Simpan</button></div></form>`, s => {
    const f = $('#aF', s);
    if (!isNew) $('#aDel', s).onclick = async () => {
      if (D.transactions.some(t => t.accountId === a.id || t.toAccountId === a.id)) return toast('Akaun ada transaksi — arkibkan sahaja', 'bad');
      if (!(await confirmBox(`Padam akaun ${esc(a.name)}?`, 'Padam'))) return;
      D.accounts = D.accounts.filter(x => x.id !== a.id); await commit('Akaun dipadam');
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
      D.categories = D.categories.filter(x => x.id !== c.id); await commit('Kategori dipadam');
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
    <div class="two"><label class="f amount-wrap"><span class="cur" style="top:62%">RM</span><span>Jumlah</span><input class="input num" name="amount" inputmode="decimal" value="${x.amount || ''}" required></label>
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
      if (!(await confirmBox('Padam transaksi berulang ini? Transaksi yang sudah dijana kekal.', 'Padam'))) return;
      D.recurring = D.recurring.filter(y => y.id !== r.id); await commit('Dipadam');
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
    <p class="tiny muted">Tip: tabung kecemasan = 3–6 × purata perbelanjaan bulanan (${M.rm(M.avgExpense(D, M.curMonth()) * 6, 0)} untuk 6 bulan).</p>
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="gDel">Padam</button>'}<button class="btn primary">Simpan</button></div></form>`, s => {
    const f = $('#gF', s);
    $$('.chip', s).forEach(c => c.onclick = () => { f.icon.value = c.dataset.i; f.name.value = c.dataset.n; if (c.dataset.n === 'Tabung Kecemasan') { const v = Math.round(M.avgExpense(D, M.curMonth()) * 6); if (v) f.target.value = v; } });
    if (!isNew) $('#gDel', s).onclick = async () => {
      if (!(await confirmBox('Padam matlamat ini? Transaksi simpanan kekal.', 'Padam'))) return;
      D.goals = D.goals.filter(x => x.id !== g.id); D.transactions.forEach(t => { if (t.goalId === g.id) t.goalId = ''; }); await commit('Dipadam');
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
    <p class="tiny muted">Baki akan susut automatik setiap kali anda merekod perbelanjaan dengan pilihan “Bayaran untuk hutang”. Ansuran bulanan digunakan untuk kira DSR.</p>
    <div class="actions">${isNew ? '' : '<button type="button" class="btn danger" id="dDel">Padam</button>'}<button class="btn primary">Simpan</button></div></form>`, s => {
    const f = $('#dF', s);
    if (!isNew) $('#dDel', s).onclick = async () => {
      if (!(await confirmBox('Padam hutang ini?', 'Padam'))) return;
      D.debts = D.debts.filter(x => x.id !== d.id); D.transactions.forEach(t => { if (t.debtId === d.id) t.debtId = ''; }); await commit('Dipadam');
    };
    f.onsubmit = async e => {
      e.preventDefault(); const v = formData(f);
      const start = num(v.startBalance);
      const rec = { ...(isNew ? { id: M.uid() } : d), name: v.name.trim(), kind: v.kind, startBalance: start, monthly: num(v.monthly), rate: num(v.rate) };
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
async function importData(j) {
  if (j.app !== 'WangKu' || !j.data?.transactions) throw new Error('Data tidak sah');
  const n = j.data.transactions.length;
  if (D.transactions.length && !(await confirmBox(`Masukkan ${n} transaksi${j.source ? ' (' + esc(j.source) + ')' : ''}? Data semasa dalam peranti akan diganti.`, 'Ya, masukkan', false))) return false;
  const sync = D.sync, settings = D.settings, gbackup = D.gbackup;
  D = { ...M.defaultData(settings.email), ...j.data, sync, gbackup };
  D.settings = { ...j.data.settings, name: settings.name || j.data.settings?.name || '', email: settings.email || '', autoLockMin: settings.autoLockMin || 3 };
  await commit(`${n} transaksi dimasukkan ✓`);
  return true;
}
async function restoreBackup(e) {
  const file = e.target.files[0]; if (!file) return;
  try { await importData(JSON.parse(await file.text())); }
  catch { toast('Fail sandaran tidak sah', 'bad'); }
}
let pendingImport = null;
async function readImportHash() {
  const h = location.hash;
  if (!h.startsWith('#import=') && !h.startsWith('#importz=')) return;
  history.replaceState(null, '', location.pathname + location.search); // buang data dari bar alamat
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
  incomeSet: () => sheet('Anggaran pendapatan bulanan', `<form id="iF"><p class="small muted" style="margin-top:0">Gaji bersih selepas KWSP/PERKESO/PCB. Digunakan untuk cadangan 50/30/20 jika pendapatan bulan ini belum direkod.</p>
    <label class="f amount-wrap"><span class="cur">RM</span><input class="input amount num" name="v" inputmode="decimal" value="${D.settings.monthlyIncome || ''}"></label>
    <button class="btn block primary">Simpan</button></form>`, s => { $('#iF', s).onsubmit = async e => { e.preventDefault(); D.settings.monthlyIncome = num(e.target.v.value); closeSheet(); await commit('Disimpan ✓'); }; }),
  csv: el => exportCSV(el.dataset.p),
  report: el => report(el.dataset.p),
  backup,
  syncNow: () => { if (!D.sync.url) return go('sync'); syncNow(); },
  copyCode: async () => {
    try { const t = await (await fetch('apps-script/Code.gs')).text(); await navigator.clipboard.writeText(t); toast('Kod disalin ✓ Tampal dalam Apps Script'); }
    catch { window.open('apps-script/Code.gs', '_blank'); }
  },
  gOn: () => enableGBackup(),
  gBackup: () => gBackupNow(),
  gOff: async () => { if (!(await confirmBox('Matikan backup Google? Backup sedia ada dalam Drive tidak dipadam.', 'Matikan'))) return; D.gbackup = null; await commit('Backup Google dimatikan'); },
  pullNow: () => { D.sync.rev = 0; pullRemote(false); },
  testUrl: async () => {
    const url = $('#syncForm [name=url]').value.trim();
    try { const j = await api('ping', {}, url); toast(`✓ Bersambung ke ${j.app} v${j.version}`); } catch (e) { toast(e.message, 'bad'); }
  },
  unlinkSheet: async () => {
    if (!(await confirmBox('Putuskan sambungan Google Sheet? Data dalam peranti dan dalam Sheet kekal, tetapi tidak lagi disegerak.', 'Putuskan'))) return;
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
    toast(p === 'granted' ? 'Notifikasi diaktifkan ✓' : 'Kebenaran notifikasi ditolak', p === 'granted' ? '' : 'bad'); render();
  },
  wipe: async () => {
    if (!(await confirmBox(D.sync.token ? 'Log keluar dan padam semua data dari peranti ini?' : 'Data TIDAK disegerak ke Google Sheet dan akan hilang selama-lamanya. Teruskan?', 'Padam & log keluar'))) return;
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
      if (cur !== first) { first = ''; cur = ''; dots(); $('#pinTitle', s).textContent = 'PIN tidak sepadan. Masukkan semula PIN baharu'; $('#pinDots', s).classList.add('shake'); setTimeout(() => $('#pinDots', s)?.classList.remove('shake'), 400); return; }
      await V.setPin(cur); await refreshLockable(); closeSheet(); toast('PIN ditetapkan ✓ App akan minta PIN bila dibuka'); render();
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
    await V.changePassword(v.old, v.pw).catch(err => { throw err; });
    if (D.sync.url && D.sync.token) {
      const oldA = await V.authKey(D.sync.email, v.old), newA = await V.authKey(D.sync.email, v.pw);
      const j = await authed('changePassword', { oldAuthKey: oldA, newAuthKey: newA });
      D.sync.token = j.token; D.sync.authKey = newA;
    }
    await V.save(D);
    e.target.reset(); toast('Kata laluan ditukar ✓');
  } catch (err) {
    // jika pelayan gagal selepas tukar setempat, kembalikan
    try { await V.changePassword(v.pw, v.old); } catch { }
    toast(err.message, 'bad');
  }
  btn.disabled = false; btn.textContent = 'Tukar kata laluan';
}

async function connectSheetFlow(url) {
  const hasPw = await V.hasPassword();
  sheet('Sambung Google Sheet', `<form id="csF"><p class="small muted" style="margin-top:0">E-mel & kata laluan ini melindungi data anda dalam Google Sheet dan digunakan untuk log masuk dari telefon lain.</p>
    <label class="f"><span>E-mel peribadi</span><input class="input" type="email" name="email" value="${esc(D.settings.email || '')}" required autocomplete="email"></label>
    <label class="f"><span>${hasPw ? 'Kata laluan WangKu anda' : 'Cipta kata laluan (min 8 aksara)'}</span><input class="input" type="password" name="pw" required minlength="${hasPw ? 1 : 8}" autocomplete="${hasPw ? 'current-password' : 'new-password'}"></label>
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

// ======================================================================= skrin auth
function pwStrength(p) {
  let s = 0;
  if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

function welcome() {
  D = null;
  root.innerHTML = `<div class="auth">
    <div class="brand"><span class="logo">RM</span>${APP_NAME}</div>
    <h1>Kawal duit anda, setiap ringgit.</h1>
    <p class="lead">Penjejak kewangan peribadi untuk rakyat Malaysia — bajet 50/30/20, multi-akaun, matlamat simpanan, hutang & nilai bersih.</p>
    <div class="feat">
      <div><span style="font-size:22px">⚡</span><span><b>Input pantas</b>Taip “Makan RM15 TnG” — siap.</span></div>
      <div><span style="font-size:22px">📊</span><span><b>Dashboard pintar</b>Aliran tunai, kadar simpanan, DSR & skor kesihatan.</span></div>
      <div><span style="font-size:22px">🔒</span><span><b>Selamat & peribadi</b>Disulitkan dalam telefon, disalin ke Google Sheet anda sendiri.</span></div>
    </div>
    <button class="btn primary block" id="goNew" style="padding:16px;font-size:17px">Mula sekarang →</button>
    <div class="row" style="justify-content:center;gap:8px;margin-top:14px;flex-wrap:wrap">
      ${G.configured() ? '<button class="btn sm" id="goG">☁️ Pulihkan dari Google</button>' : ''}
      <label class="btn sm" style="cursor:pointer">💾 Pulihkan dari fail<input type="file" accept="application/json,.json" id="goFile" hidden></label>
    </div>
    <p class="tiny muted" style="text-align:center;margin-top:18px">Percuma · Data kekal dalam telefon anda · <a href="privasi.html" target="_blank">Privasi & Terma</a> · <a href="#" id="goLogin">Lanjutan</a></p>
  </div>`;
  const begin = async (data, gbackup) => {
    D = data || M.defaultData('');
    if (gbackup) D.gbackup = gbackup;
    await V.createDeviceVault(D);
    startApp(true);
  };
  const g = $('#goG'); if (g) g.onclick = async () => { const r = await restoreFromGoogle(); if (r) { await begin({ ...M.defaultData(''), ...r.data, sync: M.defaultData('').sync }, r.gbackup); toast(`${r.data.transactions.length} transaksi dipulihkan ✓`); } };
  $('#goFile').onchange = async e => {
    try {
      const j = JSON.parse(await e.target.files[0].text());
      if (j.app !== 'WangKu' || !j.data?.transactions) throw new Error();
      await begin({ ...M.defaultData(''), ...j.data, sync: M.defaultData('').sync });
      toast(`${j.data.transactions.length} transaksi dipulihkan ✓`);
    } catch { toast('Fail sandaran tidak sah', 'bad'); }
  };
  $('#goNew').onclick = async () => {
    $('#goNew').disabled = true;
    D = M.defaultData('');
    await V.createDeviceVault(D);
    startApp(true);
    toast('Selamat datang! Tekan + untuk rekod transaksi pertama.');
  };
  $('#goLogin').onclick = e => { e.preventDefault(); authForm('login'); };
}

function authForm(mode) {
  const isNew = mode === 'new';
  root.innerHTML = `<div class="auth">
    <button class="back" id="authBack">${icon('left', 18)} Kembali</button>
    <h1>${isNew ? 'Akaun baharu' : 'Log masuk'}</h1>
    <p class="lead">${isNew ? 'E-mel & kata laluan ini melindungi data anda dan digunakan untuk log masuk ke Google Sheet.' : 'Log masuk dengan e-mel & kata laluan yang didaftarkan pada Google Sheet anda. Data akan dimuat turun ke peranti ini.'}</p>
    <form id="authF" autocomplete="on">
      ${isNew ? `<label class="f"><span>Nama panggilan</span><input class="input" name="name" placeholder="cth: Aisyah" maxlength="30" autocomplete="nickname"></label>` : ''}
      <label class="f"><span>E-mel peribadi</span><input class="input" type="email" name="email" required autocomplete="email" inputmode="email"></label>
      <label class="f"><span>Kata laluan ${isNew ? '(min 8 aksara)' : ''}</span><input class="input" type="password" name="pw" required minlength="${isNew ? 8 : 1}" autocomplete="${isNew ? 'new-password' : 'current-password'}">${isNew ? '<div class="pw-meter"><span id="pwm"></span></div>' : ''}</label>
      ${isNew ? `<label class="f"><span>Sahkan kata laluan</span><input class="input" type="password" name="pw2" required autocomplete="new-password"></label>` : ''}
      <label class="f"><span>URL Google Sheet (Apps Script Web App) ${isNew ? '<span class="muted">— pilihan, boleh tambah kemudian</span>' : ''}</span><input class="input" name="url" placeholder="https://script.google.com/macros/s/…/exec" ${isNew ? '' : 'required'} inputmode="url" autocomplete="off"></label>
      <p class="tiny muted" style="margin-top:-6px">Belum ada? Ikut <a href="panduan.html" target="_blank">panduan 5 minit</a>.</p>
      ${isNew ? '<div class="info-box tiny">⚠️ Kata laluan tidak boleh dipulihkan oleh sesiapa. Jika lupa dan tiada Google Sheet, data dalam peranti tidak dapat dibuka.</div>' : ''}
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
      await V.createVault(v.pw, data);
      await V.keepOpen(); // buka terus tanpa kata laluan; PIN pilihan
      D = data;
      startApp(true);
      if (isNew && url) syncNow(true);
      setTimeout(() => sheet('Tetapkan PIN pantas?', `<p class="small">Buka ${APP_NAME} dengan PIN 6 digit dan bukannya kata laluan penuh setiap kali.</p><div class="actions"><button class="btn" data-close>Nanti</button><button class="btn primary" id="pinYes">Tetapkan PIN</button></div>`, s => { $('#pinYes', s).onclick = pinSetup; }), 500);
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
  root.innerHTML = `<div class="auth" style="text-align:center">
    <div class="brand" style="justify-content:center"><span class="logo">RM</span>${APP_NAME}</div>
    <h1>Selamat kembali</h1>
    <p class="lead">${pinMode ? 'Masukkan PIN anda' : 'Masukkan kata laluan untuk membuka data anda'}</p>
    <div id="lockErr"></div>
    ${pinMode ? `<div class="pindots" id="pinDots">${'<i></i>'.repeat(6)}</div>
      <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button type="button" data-k="${k}">${k}</button>`).join('')}</div>
      <button class="back" style="margin:22px auto 0" id="usePw">${await V.hasPassword() ? 'Guna kata laluan' : 'Lupa PIN?'}</button>`
      : `<form id="lockF" style="text-align:left"><label class="f"><span>Kata laluan</span><input class="input" type="password" name="pw" required autocomplete="current-password" autofocus></label>
      <button class="btn primary block" id="lockBtn">Buka</button></form>
      <button class="back" style="margin:22px auto 0" id="forgot">Lupa kata laluan?</button>`}
  </div>`;
  const fail = m => { $('#lockErr').innerHTML = `<div class="err-box">${esc(m)}</div>`; };
  if (pinMode) {
    let cur = '';
    const dots = () => $$('#pinDots i').forEach((d, i) => d.classList.toggle('on', i < cur.length));
    $('#usePw').onclick = async () => (await V.hasPassword()) ? lockScreen(true) : forgotHelp();
    const press = async k => {
      cur = k === '⌫' ? cur.slice(0, -1) : (cur + k).slice(0, 6); dots();
      if (cur.length === 6) {
        try { D = await V.unlockWithPin(cur); startApp(); }
        catch (e) { cur = ''; dots(); fail(e.message); $('#pinDots').classList.add('shake'); setTimeout(() => $('#pinDots')?.classList.remove('shake'), 400); if (!(await V.hasPin())) setTimeout(() => lockScreen(true), 1200); }
      }
    };
    $('.pinpad').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k !== undefined) press(k); };
    window.onkeydown = e => { if (!D && $('.pinpad')) { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('⌫'); } };
  } else {
    $('#lockF').onsubmit = async e => {
      e.preventDefault();
      const b = $('#lockBtn'); b.disabled = true; b.textContent = 'Membuka…';
      try { D = await V.unlockWithPassword(e.target.pw.value); startApp(); }
      catch (ex) { fail(ex.message); b.disabled = false; b.textContent = 'Buka'; }
    };
    $('#forgot').onclick = () => forgotHelp();
  }
}

function forgotHelp() {
      sheet('Lupa PIN / kata laluan', `<p class="small">Data dalam peranti disulitkan dengan kata laluan anda — tiada sesiapa (termasuk pembangun) boleh membukanya tanpa kata laluan.</p>
        <p class="small"><b>Jika data disegerak ke Google Sheet:</b> buka Sheet anda, padam baris e-mel anda dalam tab <b>Pengguna</b>, kemudian pilih “Padam & mula semula” di bawah dan log masuk sebagai pengguna baharu dengan e-mel yang sama. Data anda dalam Sheet kekal dan akan dimuat turun semula.</p>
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
  if (new URLSearchParams(location.search).has('add')) { history.replaceState(null, '', location.pathname); setTimeout(() => txForm(), 300); }
}

// ======================================================================= kunci automatik
let lastActive = Date.now(), hiddenAt = 0;
['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }));
setInterval(() => { if (D && Date.now() - lastActive > (D.settings.autoLockMin || 3) * 60000) lockApp(); }, 15000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (D && D.sync.dirty) syncNow(); if (D && G.hasToken() && D.gbackup?.key) { clearTimeout(gTimer); gBackupNow(true); } }
  else if (D && hiddenAt && Date.now() - hiddenAt > (D.settings.autoLockMin || 3) * 60000) lockApp();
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
  if (await V.isOpenDevice()) { D = await V.unlockDevice(); startApp(); }
  else if (await V.hasVault()) lockScreen();
  else if (pendingImport) { D = M.defaultData(''); await V.createDeviceVault(D); startApp(true); }
  else welcome();
})();

// untuk ujian
window.__wk = { M, V, get D() { return D; } };
