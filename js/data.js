// WangKu – model data, pengiraan metrik & input pantas

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const monthOf = iso => String(iso || '').slice(0, 7);
export const curMonth = () => todayISO().slice(0, 7);
export function addMonths(ym, n) {
  let [y, m] = ym.split('-').map(Number);
  m += n;
  while (m > 12) { m -= 12; y++; }
  while (m < 1) { m += 12; y--; }
  return `${y}-${String(m).padStart(2, '0')}`;
}
const BULAN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const BULAN_PENUH = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
export const monthLabel = (ym, full) => { const [y, m] = ym.split('-'); return `${(full ? BULAN_PENUH : BULAN)[+m - 1]} ${y}`; };
export const fmtDate = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
export const fmtDateLong = iso => { const [y, m, d] = iso.split('-'); return `${+d} ${BULAN[+m - 1]} ${y}`; };

const nf = new Intl.NumberFormat('ms-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('ms-MY', { maximumFractionDigits: 0 });
export const rm = (n, dp = 2) => (n < 0 ? '-' : '') + 'RM' + (dp ? nf : nf0).format(Math.abs(n || 0));
export const pct = n => (isFinite(n) ? (n * 100).toFixed(1) + '%' : '—');
export const r2 = n => Math.round((Number(n) || 0) * 100) / 100;

export const TYPES = {
  expense: { label: 'Perbelanjaan', sign: -1 },
  income: { label: 'Pendapatan', sign: 1 },
  saving: { label: 'Simpanan/Pelaburan', sign: -1 },
  transfer: { label: 'Pindahan', sign: 0 },
};
export const GROUPS = {
  needs: { label: 'Keperluan', target: 0.5, color: 'var(--needs)' },
  wants: { label: 'Kehendak', target: 0.3, color: 'var(--wants)' },
  savings: { label: 'Simpanan & Hutang', target: 0.2, color: 'var(--savings)' },
  income: { label: 'Pendapatan', target: 0, color: 'var(--income)' },
};
export const ACC_TYPES = {
  bank: 'Akaun Bank', ewallet: 'E-dompet', cash: 'Tunai', credit: 'Kad Kredit', investment: 'Pelaburan/Simpanan',
};
export const DEBT_KINDS = ['PTPTN', 'Kad Kredit', 'Pinjaman Peribadi', 'Pinjaman Kereta', 'Pinjaman Perumahan', 'Lain-lain'];
export const ASSET_KINDS = ['Hartanah', 'Kenderaan', 'Pelaburan', 'Emas', 'KWSP', 'Lain-lain'];

export function defaultData(email) {
  const c = (name, type, group, icon, budget = 0, extra = {}) => ({ id: uid(), name, type, group, icon, budget, ...extra });
  const categories = [
    c('Gaji', 'income', 'income', '💼'),
    c('Bonus / Komisen', 'income', 'income', '🎯'),
    c('Dividen (ASB/TH)', 'income', 'income', '📈'),
    c('Kerja Sampingan', 'income', 'income', '🛠️'),
    c('Pendapatan Lain', 'income', 'income', '➕'),
    c('Sewa / Ansuran Rumah', 'expense', 'needs', '🏠'),
    c('Ansuran Kereta', 'expense', 'needs', '🚗'),
    c('Bil Elektrik & Air', 'expense', 'needs', '💡', 150),
    c('Internet & Telefon', 'expense', 'needs', '📶', 120),
    c('Barang Dapur', 'expense', 'needs', '🛒', 400),
    c('Makan & Minum', 'expense', 'needs', '🍛', 450),
    c('Petrol & Tol', 'expense', 'needs', '⛽', 300),
    c('Pengangkutan Awam', 'expense', 'needs', '🚆', 0),
    c('Takaful / Insurans', 'expense', 'needs', '🛡️', 0),
    c('Kesihatan', 'expense', 'needs', '💊', 50),
    c('Makan Luar & Kafe', 'expense', 'wants', '☕', 200),
    c('Langganan (Netflix/Spotify)', 'expense', 'wants', '🎬', 60),
    c('Membeli-belah', 'expense', 'wants', '🛍️', 200),
    c('Hobi & Hiburan', 'expense', 'wants', '🎮', 100),
    c('Percutian', 'expense', 'wants', '✈️', 0),
    c('Zakat & Sedekah', 'expense', 'needs', '🤲', 0),
    c('Bayaran Hutang Tambahan', 'expense', 'savings', '💳'),
    c('Tabung Kecemasan', 'saving', 'savings', '🆘'),
    c('Pelaburan (ASB/TH/Emas)', 'saving', 'savings', '📊', 0, { invest: true }),
    c('Tabung Khas (Sinking Fund)', 'saving', 'savings', '🎯'),
    c('Pelarasan Baki', 'adjust', 'income', '⚖️', 0, { system: true }),
  ];
  const a = (name, type, color) => ({ id: uid(), name, type, opening: 0, color });
  return {
    v: 3,
    settings: { name: '', email, alertPct: 80, autoLockMin: 3, monthlyIncome: 0, emergencyTarget: 6, theme: 'aurora', workHours: 160, familyStatus: 'bujang', mode: 'pro', largeText: false, privacyShield: true },
    accounts: [
      a('Maybank', 'bank', '#F2B705'), a('CIMB', 'bank', '#C8102E'), a('TnG eWallet', 'ewallet', '#1A5DBB'),
      a('MAE', 'ewallet', '#E8A317'), a('Tunai', 'cash', '#2E8B57'), a('Kad Kredit', 'credit', '#6B4FBB'),
      a('ASB / Tabung Haji', 'investment', '#0E7C5A'),
    ],
    categories,
    transactions: [],
    recurring: [],
    goals: [],
    debts: [],
    assets: [],
    inbox: [],
    impulseVault: [],
    challenges: { rm10: [], noSpend: [] },
    sync: { url: '', email, token: '', authKey: '', rev: 0, dirty: false, lastSync: 0, webhookKey: '' },
  };
}

// ------------------------------------------------------------------ indeks
export function indexes(D) {
  const cat = Object.fromEntries(D.categories.map(c => [c.id, c]));
  const acc = Object.fromEntries(D.accounts.map(a => [a.id, a]));
  return { cat, acc };
}

export function accountBalances(D) {
  const bal = Object.fromEntries(D.accounts.map(a => [a.id, Number(a.opening) || 0]));
  for (const t of D.transactions) {
    const amt = Number(t.amount) || 0;
    if (t.type === 'income') bal[t.accountId] = (bal[t.accountId] || 0) + amt;
    else if (t.type === 'expense') bal[t.accountId] = (bal[t.accountId] || 0) - amt;
    else if (t.type === 'adjust') bal[t.accountId] = (bal[t.accountId] || 0) + amt;
    else if (t.type === 'transfer' || t.type === 'saving') {
      bal[t.accountId] = (bal[t.accountId] || 0) - amt;
      if (t.toAccountId) bal[t.toAccountId] = (bal[t.toAccountId] || 0) + amt;
    }
  }
  return bal;
}

export function goalSaved(D, g) {
  return (Number(g.initial) || 0) + D.transactions.filter(t => t.goalId === g.id).reduce((s, t) => s + (+t.amount || 0), 0);
}
export function debtBalance(D, d) {
  return Math.max(0, (Number(d.startBalance) || 0) - D.transactions.filter(t => t.debtId === d.id).reduce((s, t) => s + (+t.amount || 0), 0));
}

export function payoff(balance, monthly, ratePct) {
  if (balance <= 0) return { months: 0, interest: 0, points: [0] };
  if (!monthly || monthly <= 0) return { months: Infinity, interest: 0, points: [balance] };
  const r = (Number(ratePct) || 0) / 100 / 12;
  let b = balance, m = 0, interest = 0;
  const points = [b];
  while (b > 0.005 && m < 600) {
    const i = b * r;
    if (monthly <= i) return { months: Infinity, interest: 0, points };
    interest += i;
    b = b + i - monthly;
    m++;
    points.push(Math.max(0, b));
  }
  return { months: m, interest, points };
}

export function monthStats(D, ym) {
  const { cat } = indexes(D);
  const s = { income: 0, expense: 0, saving: 0, invest: 0, needs: 0, wants: 0, savingsGroup: 0, byCat: {}, count: 0 };
  for (const t of D.transactions) {
    if (monthOf(t.date) !== ym) continue;
    const amt = Number(t.amount) || 0;
    const c = cat[t.categoryId];
    s.count++;
    if (t.type === 'income') s.income += amt;
    else if (t.type === 'expense') {
      s.expense += amt;
      const g = c ? c.group : 'needs';
      if (g === 'wants') s.wants += amt; else if (g === 'savings') s.savingsGroup += amt; else s.needs += amt;
      if (c) s.byCat[c.id] = (s.byCat[c.id] || 0) + amt;
    } else if (t.type === 'saving') {
      s.saving += amt;
      s.savingsGroup += amt;
      if (c && c.invest) s.invest += amt;
      if (c) s.byCat[c.id] = (s.byCat[c.id] || 0) + amt;
    }
  }
  s.net = s.income - s.expense;
  s.unallocated = s.income - s.expense - s.saving;
  return s;
}

export function liquidTotal(D, bal) {
  return D.accounts.filter(a => !a.archived && ['bank', 'ewallet', 'cash'].includes(a.type))
    .reduce((s, a) => s + Math.max(0, bal[a.id] || 0), 0);
}

export function avgExpense(D, ym, n = 3) {
  let tot = 0, cnt = 0;
  for (let i = 0; i < n; i++) {
    const st = monthStats(D, addMonths(ym, -i));
    if (st.expense > 0) { tot += st.expense; cnt++; }
  }
  return cnt ? tot / cnt : 0;
}

export function netWorth(D, bal = accountBalances(D)) {
  const accounts = D.accounts.filter(a => !a.archived).reduce((s, a) => s + (bal[a.id] || 0), 0);
  const assets = D.assets.reduce((s, a) => s + (+a.value || 0), 0);
  const debts = D.debts.reduce((s, d) => s + debtBalance(D, d), 0);
  return { accounts, assets, debts, total: accounts + assets - debts };
}

export function health(D, ym) {
  const st = monthStats(D, ym);
  const bal = accountBalances(D);
  const inc = st.income;
  const avgExp = avgExpense(D, ym);
  const liquid = liquidTotal(D, bal);
  const debtMonthly = D.debts.filter(d => debtBalance(D, d) > 0).reduce((s, d) => s + (+d.monthly || 0), 0);
  const m = {
    savingsRate: inc ? st.saving / inc : NaN,
    investRate: inc ? st.invest / inc : NaN,
    emergency: avgExp ? liquid / avgExp : NaN,
    needsRatio: inc ? st.needs / inc : NaN,
    wantsRatio: inc ? st.wants / inc : NaN,
    dsr: inc ? debtMonthly / inc : NaN,
    debtMonthly, liquid, avgExp,
  };
  const sc = (v, steps) => { if (!isFinite(v)) return 0; for (const [cond, p] of steps) if (cond(v)) return p; return 0; };
  const parts = [
    { key: 'savingsRate', label: 'Kadar simpanan', max: 25, target: '≥ 20%', score: sc(m.savingsRate, [[v => v >= 0.2, 25], [v => v >= 0.1, 15], [v => v > 0, 8]]) },
    { key: 'investRate', label: 'Kadar pelaburan', max: 20, target: '≥ 10%', score: sc(m.investRate, [[v => v >= 0.1, 20], [v => v >= 0.05, 12], [v => v > 0, 5]]) },
    { key: 'emergency', label: 'Dana kecemasan', max: 25, target: '3–6 bulan', score: sc(m.emergency, [[v => v >= 6, 25], [v => v >= 3, 18], [v => v >= 1, 8]]) },
    { key: 'needsRatio', label: 'Keperluan / pendapatan', max: 15, target: '≤ 50%', score: sc(m.needsRatio, [[v => v <= 0.5, 15], [v => v <= 0.6, 8]]) },
    { key: 'dsr', label: 'Nisbah hutang (DSR)', max: 15, target: '≤ 30%', score: inc ? sc(m.dsr, [[v => v <= 0.3, 15], [v => v <= 0.4, 8]]) : 0 },
  ];
  const total = inc ? parts.reduce((s, p) => s + p.score, 0) : null;
  const grade = total === null ? 'Tiada data' : total >= 80 ? 'Cemerlang' : total >= 60 ? 'Baik' : total >= 40 ? 'Sederhana' : 'Perlu perhatian';
  return { st, m, parts, total, grade };
}

// ------------------------------------------------------------------ berulang
export function runRecurring(D) {
  const now = todayISO();
  const ym = curMonth();
  const day = +now.slice(8, 10);
  let made = 0;
  for (const r of D.recurring) {
    if (!r.active) continue;
    let m = r.lastRun ? addMonths(r.lastRun, 1) : (r.startMonth || ym);
    let guard = 0;
    while (m <= ym && guard++ < 36) {
      if (m === ym && day < (+r.day || 1)) break;
      const [y, mm] = m.split('-').map(Number);
      const last = new Date(y, mm, 0).getDate();
      const dd = String(Math.min(+r.day || 1, last)).padStart(2, '0');
      D.transactions.push({
        id: uid(), date: `${m}-${dd}`, type: r.type, categoryId: r.categoryId || '', accountId: r.accountId,
        toAccountId: r.toAccountId || '', amount: r2(r.amount), note: r.name, goalId: r.goalId || '', debtId: r.debtId || '',
        recurringId: r.id, createdAt: Date.now(),
      });
      r.lastRun = m;
      made++;
      m = addMonths(m, 1);
    }
  }
  return made;
}

// ------------------------------------------------------------------ input pantas
const KEYWORDS = [
  [/gaji|salary|elaun/, 'Gaji', 'income'],
  [/bonus|komisen|insentif/, 'Bonus / Komisen', 'income'],
  [/dividen|hibah|asb.*div/, 'Dividen (ASB/TH)', 'income'],
  [/freelance|sampingan|side|upah/, 'Kerja Sampingan', 'income'],
  [/sewa|rumah|ansuran rumah|mortgage/, 'Sewa / Ansuran Rumah'],
  [/kereta|car loan/, 'Ansuran Kereta'],
  [/tnb|elektrik|letrik|air|syabas|indah water|bil/, 'Bil Elektrik & Air'],
  [/internet|unifi|maxis|celcom|digi|umobile|yes|telefon|topup|top up|prepaid/, 'Internet & Telefon'],
  [/dapur|groceri|grocery|mydin|lotus|tesco|aeon|giant|99 speedmart|speedmart|jaya grocer|econsave/, 'Barang Dapur'],
  [/petrol|minyak|ron95|ron97|shell|petronas|caltex|bhp|tol|toll|parking|letak kereta/, 'Petrol & Tol'],
  [/grab|lrt|mrt|ktm|bas|bus|teksi|taxi|maxim|indrive/, 'Pengangkutan Awam'],
  [/takaful|insurans|insurance/, 'Takaful / Insurans'],
  [/klinik|ubat|farmasi|hospital|doktor|guardian|watsons/, 'Kesihatan'],
  [/kopi|kafe|cafe|starbucks|zus|tealive|bubble|mcd|kfc|pizza|dinner luar|makan luar/, 'Makan Luar & Kafe'],
  [/makan|minum|nasi|sarapan|breakfast|lunch|tengah hari|malam|roti|mee|mamak|teh/, 'Makan & Minum'],
  [/netflix|spotify|youtube|disney|astro|icloud|google one|langganan|subscription/, 'Langganan (Netflix/Spotify)'],
  [/shopee|lazada|baju|kasut|shopping|beli|tiktok shop|zalora|uniqlo/, 'Membeli-belah'],
  [/wayang|movie|game|hobi|gym|futsal|badminton|konsert/, 'Hobi & Hiburan'],
  [/cuti|hotel|travel|percutian|flight|tiket kapal terbang|airasia/, 'Percutian'],
  [/zakat|sedekah|derma|infaq|masjid/, 'Zakat & Sedekah'],
  [/ptptn|kad kredit|credit card|hutang|loan/, 'Bayaran Hutang Tambahan'],
  [/kecemasan|emergency/, 'Tabung Kecemasan', 'saving'],
  [/asb|tabung haji|\bth\b|emas|gold|unit amanah|saham|stock|invest|pelaburan|versa|stashaway|kwsp/, 'Pelaburan (ASB/TH/Emas)', 'saving'],
  [/simpan|tabung|saving/, 'Tabung Khas (Sinking Fund)', 'saving'],
];

const ACC_ALIASES = [
  [/\btng\b|touch ?n ?go|touchngo|ewallet tng/, 'tng'],
  [/\bmae\b/, 'mae'],
  [/maybank|\bmbb\b|m2u/, 'maybank'],
  [/cimb/, 'cimb'],
  [/tunai|cash|duit poket/, 'tunai'],
  [/kad kredit|credit|\bcc\b|visa|mastercard/, 'kad kredit'],
  [/bank islam|\bbimb\b/, 'bank islam'],
  [/rhb/, 'rhb'], [/public bank|\bpbb\b/, 'public'], [/bank rakyat/, 'bank rakyat'], [/hong leong|\bhlb\b/, 'hong leong'],
  [/boost/, 'boost'], [/grabpay/, 'grabpay'], [/shopeepay/, 'shopeepay'], [/bsn/, 'bsn'], [/ambank/, 'ambank'],
];

function findAccount(D, text) {
  const acts = D.accounts.filter(a => !a.archived);
  // nama akaun sendiri dahulu (paling panjang dahulu)
  const sorted = [...acts].sort((a, b) => b.name.length - a.name.length);
  for (const a of sorted) {
    const n = a.name.toLowerCase();
    if (n.length >= 3 && text.includes(n)) return { acc: a, match: n };
  }
  for (const [re, key] of ACC_ALIASES) {
    const m = text.match(re);
    if (m) {
      const a = acts.find(x => x.name.toLowerCase().includes(key));
      if (a) return { acc: a, match: m[0] };
    }
  }
  return null;
}

export function parseQuick(D, raw) {
  let text = ' ' + raw.toLowerCase().trim() + ' ';
  const out = { type: 'expense', amount: 0, categoryId: '', accountId: '', toAccountId: '', note: '' };
  const am = text.match(/(?:rm\s*)?(\d+(?:[.,]\d{1,2})?)\s*(k\b)?/);
  if (am) {
    out.amount = parseFloat(am[1].replace(',', '.')) * (am[2] ? 1000 : 1);
    text = text.replace(am[0], ' ');
  }
  // pindahan: "pindah 200 maybank ke tng"
  if (/pindah|transfer|tukar ke|topup tng|reload/.test(text)) {
    const parts = text.split(/\bke\b|\bto\b|->/);
    const from = findAccount(D, parts[0] || '');
    const to = findAccount(D, parts.slice(1).join(' ') || '');
    if (from || to) {
      out.type = 'transfer';
      out.accountId = from ? from.acc.id : '';
      out.toAccountId = to ? to.acc.id : '';
      out.note = 'Pindahan';
      return out;
    }
  }
  const found = findAccount(D, text);
  if (found) { out.accountId = found.acc.id; text = text.replace(found.match, ' '); }
  const cats = D.categories.filter(c => !c.archived && !c.system);
  // padanan nama kategori pengguna dahulu
  let cat = cats.find(c => text.includes(c.name.toLowerCase()));
  if (!cat) {
    for (const [re, name, type] of KEYWORDS) {
      if (re.test(text)) {
        cat = cats.find(c => c.name === name) || cats.find(c => (type || 'expense') === c.type && c.name.toLowerCase().includes(name.split(' ')[0].toLowerCase()));
        if (cat) break;
      }
    }
  }
  if (cat) { out.categoryId = cat.id; out.type = cat.type; }
  const note = raw.replace(/rm\s*\d+(?:[.,]\d{1,2})?|\b\d+(?:[.,]\d{1,2})?\b/i, '').replace(/\s+/g, ' ').trim();
  out.note = note.charAt(0).toUpperCase() + note.slice(1);
  if (found) out.note = out.note.replace(new RegExp(found.match.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').trim();
  return out;
}

// Data untuk Google Sheet (tambah lajur nama supaya mudah dibaca dalam Sheet)
export function forSheet(D) {
  const { cat, acc } = indexes(D);
  const bal = accountBalances(D);
  return {
    settings: D.settings,
    transactions: D.transactions.map(t => ({
      ...t,
      typeLabel: t.type === 'adjust' ? 'Pelarasan' : TYPES[t.type]?.label || t.type,
      groupLabel: cat[t.categoryId] && cat[t.categoryId].group !== 'income' ? GROUPS[cat[t.categoryId].group]?.label : (t.type === 'income' ? 'Pendapatan' : ''),
      categoryName: cat[t.categoryId]?.name || '',
      accountName: acc[t.accountId]?.name || '',
      toAccountName: acc[t.toAccountId]?.name || '',
    })).sort((a, b) => a.date < b.date ? -1 : 1),
    accounts: D.accounts.map(a => ({ ...a, balance: r2(bal[a.id]) })),
    categories: D.categories,
    recurring: D.recurring,
    goals: D.goals.map(g => ({ ...g, saved: r2(goalSaved(D, g)) })),
    debts: D.debts.map(d => ({ ...d, balance: r2(debtBalance(D, d)) })),
    assets: D.assets,
    inbox: D.inbox || [],
  };
}

export function fromSheet(remote, local) {
  const D = local || defaultData(remote.settings?.email || '');
  const strip = (list, keys) => (list || []).map(o => { const c = { ...o }; keys.forEach(k => delete c[k]); return c; });
  D.settings = { ...D.settings, ...(remote.settings || {}) };
  D.accounts = strip(remote.accounts, ['balance']);
  D.categories = remote.categories || [];
  D.transactions = strip(remote.transactions, ['typeLabel', 'groupLabel', 'categoryName', 'accountName', 'toAccountName']);
  D.recurring = remote.recurring || [];
  D.goals = strip(remote.goals, ['saved']);
  D.debts = strip(remote.debts, ['balance']);
  D.assets = remote.assets || [];
  D.inbox = remote.inbox || D.inbox || [];
  D.impulseVault ||= [];
  D.challenges ||= { rm10: [], noSpend: [] };
  if (!D.categories.length) D.categories = defaultData('').categories;
  if (!D.categories.some(c => c.system)) D.categories.push(defaultData('').categories.find(c => c.system));
  return D;
}

export function ensureUpgrades(D) {
  D.settings ||= {};
  D.settings.theme ||= 'aurora';
  D.settings.workHours ||= 160;
  D.settings.familyStatus ||= 'bujang';
  D.settings.mode ||= 'pro';
  D.settings.largeText = !!D.settings.largeText;
  if (D.settings.privacyShield === undefined) D.settings.privacyShield = true;
  D.inbox ||= [];
  D.impulseVault ||= [];
  D.challenges ||= { rm10: [], noSpend: [] };
  D.challenges.rm10 ||= [];
  D.challenges.noSpend ||= [];
  D.sync ||= { url: '', email: '', token: '', authKey: '', rev: 0, dirty: false, lastSync: 0, webhookKey: '' };
  return D;
}
