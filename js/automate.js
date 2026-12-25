// WangKu – Enjin Automasi Bank Malaysia, Input Suara BM, Radar Bil & Tabung Musim
import * as M from './data.js';

// ======================================================================= 1. Parser Notifikasi & E-mel Bank Malaysia
const BANK_DETECT = [
  { re: /\bmae\b/i, acc: 'mae', label: 'MAE' },
  { re: /maybank|m2u/i, acc: 'maybank', label: 'Maybank' },
  { re: /cimb|octo/i, acc: 'cimb', label: 'CIMB' },
  { re: /touch ?['’]?n ?go|\btng\b|tngo|duitnow.*tng/i, acc: 'tng', label: 'TnG eWallet' },
  { re: /gxbank|\bgx\b/i, acc: 'gxbank', label: 'GXBank' },
  { re: /bank islam|\bbimb\b/i, acc: 'bank islam', label: 'Bank Islam' },
  { re: /\brhb\b/i, acc: 'rhb', label: 'RHB' },
  { re: /public bank|\bpbb\b/i, acc: 'public', label: 'Public Bank' },
  { re: /hong leong|\bhlb\b/i, acc: 'hong leong', label: 'Hong Leong' },
  { re: /boost/i, acc: 'boost', label: 'Boost' },
  { re: /grabpay/i, acc: 'grabpay', label: 'GrabPay' },
  { re: /shopeepay/i, acc: 'shopeepay', label: 'ShopeePay' },
  { re: /kad kredit|credit card|visa|mastercard/i, acc: 'kad kredit', label: 'Kad Kredit' },
];

const INCOME_RE = /\b(received|terima|diterima|credited|dikreditkan|salary|gaji|masuk|refund|cashback|dividen|hibah|bonus|deposit received|duit masuk|incoming)\b/i;
const TRANSFER_RE = /\b(top ?up|reload|tambah nilai|own account|akaun sendiri|self transfer|pindahan sendiri)\b/i;

// Penapis sekuriti Anti-OTP / Anti-TAC: sekat mesej sensitif bank daripada disimpan
export const SENSITIVE_BANK_RE = /\b(otp|tac|pac|cvv|cvc|pin|passcode|password|kata laluan|kod pengesahan|verification code|security code|one[- ]?time|do not share|jangan kongsi|authori[sz]ation code|secure2u approve|approve request)\b/i;
export function isSensitiveMessage(text) {
  return SENSITIVE_BANK_RE.test(String(text || ''));
}

function matchAccByKey(D, key) {
  const acts = D.accounts.filter(a => !a.archived);
  const k = String(key || '').toLowerCase();
  if (!k) return acts[0]?.id || '';
  return acts.find(a => a.name.toLowerCase().includes(k))?.id || acts[0]?.id || '';
}

function extractAmount(text) {
  // Utama: RM 1,234.56 atau MYR 45.00
  const m1 = text.match(/(?:RM|MYR)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i);
  if (m1) return parseFloat(m1[1].replace(/,/g, ''));
  const m2 = text.match(/\b([0-9]+(?:\.[0-9]{2}))\b/);
  if (m2) return parseFloat(m2[1]);
  return 0;
}

function extractMerchant(text) {
  const patterns = [
    /(?:paid to|payment to|bayaran kepada|kepada|spent at|purchase at|at|di|from|daripada|to)\s+([A-Za-z0-9 &'\-\/\.]{2,42}?)(?:\s+(?:on|via|ref|using|pada|melalui|successful|berjaya|with|card|acct|\d{2}[\/\-]|\.|,|!)|$)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const clean = m[1].replace(/\s+/g, ' ').trim();
      if (clean.length >= 2 && !/^(your|akaun|account|rm|myr|bank)$/i.test(clean)) return clean;
    }
  }
  return text.replace(/(?:RM|MYR)\s*[0-9,.]+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 48);
}

function extractDate(text) {
  const iso = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const dmy = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2}|\d{2})\b/);
  if (dmy) {
    const y = dmy[3].length === 2 ? '20' + dmy[3] : dmy[3];
    return `${y}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return M.todayISO();
}

export function fingerprint(date, amount, note) {
  return `${date}|${M.r2(amount).toFixed(2)}|${String(note || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20)}`;
}

export function parseBankText(D, rawText, sourceHint = '') {
  const raw = String(rawText || '').trim();
  if (!raw || isSensitiveMessage(raw)) return null;
  const combined = `${sourceHint} ${raw}`;
  const amount = extractAmount(combined);
  if (!amount || amount <= 0) return null;

  let bank = null;
  for (const b of BANK_DETECT) {
    if (b.re.test(combined)) { bank = b; break; }
  }

  const isIncome = INCOME_RE.test(raw);
  const isTransfer = !isIncome && TRANSFER_RE.test(raw);
  const type = isIncome ? 'income' : isTransfer ? 'transfer' : 'expense';
  const merchant = extractMerchant(raw);
  const date = extractDate(raw);

  // Gunakan enjin kata kunci WangKu untuk teka kategori paling tepat
  const quick = M.parseQuick(D, `${merchant} ${raw}`);
  let categoryId = '';
  if (type !== 'transfer') {
    const validCat = D.categories.find(c => c.id === quick.categoryId && c.type === type && !c.archived && !c.system);
    if (validCat) categoryId = validCat.id;
    else {
      const fallback = D.categories.find(c => c.type === type && !c.archived && !c.system && (type === 'income' ? /gaji|lain/i.test(c.name) : /makan|beli|dapur/i.test(c.name)))
        || D.categories.find(c => c.type === type && !c.archived && !c.system);
      categoryId = fallback?.id || '';
    }
  }

  const accountId = bank ? matchAccByKey(D, bank.acc) : (quick.accountId || D.accounts.find(a => !a.archived)?.id || '');
  const note = merchant || (isIncome ? 'Wang Masuk Bank' : 'Transaksi Bank');
  return {
    id: M.uid(),
    date,
    type,
    amount: M.r2(amount),
    note,
    accountId,
    toAccountId: '',
    categoryId,
    source: sourceHint || bank?.label || 'Notifikasi Bank',
    raw: raw.slice(0, 180),
    fp: fingerprint(date, amount, note),
    createdAt: Date.now(),
  };
}

export function parseBankBulk(D, multilineText, sourceHint = '') {
  const lines = String(multilineText || '').split(/\r?\n+/).map(s => s.trim()).filter(Boolean);
  const items = [];
  for (const line of lines) {
    const parsed = parseBankText(D, line, sourceHint);
    if (parsed) items.push(parsed);
  }
  return items;
}

// ======================================================================= 2. Import Penyata CSV Bank Malaysia
function splitCSVLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function parseBankCSV(D, csvText, accountId = '') {
  const lines = String(csvText || '').replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  // Cari baris tajuk (header)
  let hIdx = 0;
  for (let i = 0; i < Math.min(12, lines.length); i++) {
    if (/date|tarikh/i.test(lines[i]) && /amount|debit|credit|jumlah|description|butiran|details|catatan/i.test(lines[i])) {
      hIdx = i; break;
    }
  }
  const cols = splitCSVLine(lines[hIdx]).map(c => c.toLowerCase());
  const findCol = re => cols.findIndex(c => re.test(c));
  const iDate = findCol(/date|tarikh/);
  const iDesc = findCol(/desc|detail|butiran|catatan|merchant|particular|remark|reference/);
  const iDebit = findCol(/debit|withdrawal|keluar|out|paid/);
  const iCredit = findCol(/credit|deposit|masuk|in|received/);
  const iAmt = findCol(/^amount|jumlah|rm|myr/);

  const cleanNum = v => {
    const n = parseFloat(String(v || '').replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  };

  const out = [];
  for (let r = hIdx + 1; r < lines.length; r++) {
    const row = splitCSVLine(lines[r]);
    if (row.length < 2) continue;
    const desc = (iDesc >= 0 ? row[iDesc] : row.join(' ')).trim();
    const rawDate = iDate >= 0 ? row[iDate] : '';
    const date = extractDate(rawDate || desc);

    let amt = 0, type = 'expense';
    if (iDebit >= 0 || iCredit >= 0) {
      const deb = iDebit >= 0 ? Math.abs(cleanNum(row[iDebit])) : 0;
      const cre = iCredit >= 0 ? Math.abs(cleanNum(row[iCredit])) : 0;
      if (cre > 0) { amt = cre; type = 'income'; }
      else if (deb > 0) { amt = deb; type = 'expense'; }
    } else if (iAmt >= 0) {
      const v = cleanNum(row[iAmt]);
      if (v !== 0) { amt = Math.abs(v); type = v > 0 && INCOME_RE.test(desc) ? 'income' : v < 0 ? 'expense' : (INCOME_RE.test(desc) ? 'income' : 'expense'); }
    }
    if (amt <= 0) continue;

    const quick = M.parseQuick(D, desc);
    const validCat = D.categories.find(c => c.id === quick.categoryId && c.type === type && !c.archived && !c.system);
    const fallbackCat = D.categories.find(c => c.type === type && !c.archived && !c.system);
    out.push({
      id: M.uid(),
      date,
      type,
      amount: M.r2(amt),
      note: desc.slice(0, 70) || 'Import Penyata CSV',
      accountId: accountId || quick.accountId || D.accounts.find(a => !a.archived)?.id || '',
      toAccountId: '',
      categoryId: validCat?.id || fallbackCat?.id || '',
      source: 'Penyata CSV',
      raw: desc.slice(0, 140),
      fp: fingerprint(date, amt, desc),
      createdAt: Date.now(),
    });
  }
  return out;
}

export function isDuplicateTx(D, item) {
  const fp = item.fp || fingerprint(item.date, item.amount, item.note);
  const inTx = D.transactions.some(t => t.date === item.date && Math.abs((+t.amount || 0) - item.amount) < 0.01 && (fingerprint(t.date, t.amount, t.note) === fp || (t.note || '').toLowerCase() === (item.note || '').toLowerCase()));
  const inBox = (D.inbox || []).some(t => (t.fp || fingerprint(t.date, t.amount, t.note)) === fp);
  return inTx || inBox;
}

// ======================================================================= 3. Penukar Nombor Pertuturan Bahasa Melayu (Input Suara)
const BM_NUMS = {
  kosong: 0, sifar: 0, satu: 1, se: 1, dua: 2, tiga: 3, empat: 4, lima: 5,
  enam: 6, tujuh: 7, lapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11,
};

export function parseSpokenMalay(raw) {
  let s = String(raw || '').toLowerCase().trim();
  // Tukar "ringgit" / "rm" dengan kata nombor mudah (cth "dua belas ringgit lima puluh sen" -> "RM12.50")
  if (/\d/.test(s)) {
    return s.replace(/(\d+)\s*ringgit\s*(\d+)\s*sen/g, 'RM$1.$2')
      .replace(/(\d+)\s*ringgit/g, 'RM$1')
      .replace(/ringgit\s*(\d+)/g, 'RM$1');
  }
  const tokens = s.split(/\s+/);
  let total = 0, cur = 0, sen = 0, inSen = false, foundNum = false;
  const kept = [];
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    if (w === 'ringgit') { total += cur; cur = 0; foundNum = true; continue; }
    if (w === 'sen') { sen = cur; cur = 0; inSen = false; foundNum = true; continue; }
    if (w === 'seratus') { cur += 100; foundNum = true; continue; }
    if (w === 'seribu') { cur += 1000; foundNum = true; continue; }
    if (w === 'belas') { cur = (cur || 1) + 10; foundNum = true; continue; }
    if (w === 'puluh') { cur = (cur || 1) * 10; foundNum = true; continue; }
    if (w === 'ratus') { cur = (cur || 1) * 100; foundNum = true; continue; }
    if (w === 'ribu') { total += (cur || 1) * 1000; cur = 0; foundNum = true; continue; }
    if (w === 'setengah') { sen = 50; foundNum = true; continue; }
    if (w in BM_NUMS) {
      if (inSen) sen += BM_NUMS[w];
      else cur += BM_NUMS[w];
      foundNum = true;
      continue;
    }
    kept.push(w);
  }
  total += cur;
  if (foundNum && total > 0) {
    const val = total + (sen ? sen / 100 : 0);
    return `${kept.join(' ')} RM${val.toFixed(sen ? 2 : 0)}`.trim();
  }
  return raw;
}

// ======================================================================= 4. Radar Bil & Langganan Akan Datang
export function upcomingBills(D, horizonDays = 14) {
  const now = new Date(M.todayISO() + 'T00:00:00');
  const todayDay = now.getDate();
  const y = now.getFullYear(), m = now.getMonth();
  const daysCurMonth = new Date(y, m + 1, 0).getDate();
  const { cat, acc } = M.indexes(D);

  const list = [];
  for (const r of (D.recurring || [])) {
    if (!r.active || r.type === 'income') continue;
    const targetDay = Math.min(+r.day || 1, daysCurMonth);
    let diff = targetDay - todayDay;
    let dueDate;
    if (diff >= 0) {
      dueDate = new Date(y, m, targetDay);
    } else {
      const nextDays = new Date(y, m + 2, 0).getDate();
      const nd = Math.min(+r.day || 1, nextDays);
      dueDate = new Date(y, m + 1, nd);
      diff = Math.round((dueDate - now) / 86400000);
    }
    if (diff <= horizonDays) {
      list.push({
        id: r.id,
        name: r.name,
        amount: +r.amount || 0,
        day: r.day,
        inDays: diff,
        dueISO: `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(2, '0')}-${String(dueDate.getDate()).padStart(2, '0')}`,
        icon: cat[r.categoryId]?.icon || '🔄',
        account: acc[r.accountId]?.name || '',
      });
    }
  }
  list.sort((a, b) => a.inDays - b.inDays);
  const total = list.reduce((s, x) => s + x.amount, 0);
  const allMonthlyFixed = (D.recurring || []).filter(r => r.active && r.type !== 'income').reduce((s, r) => s + (+r.amount || 0), 0);
  return { list, total, allMonthlyFixed };
}

// ======================================================================= 5. Templat Tabung Musim Malaysia (Sinking Funds)
export const SINKING_PRESETS = [
  { icon: '🚗', name: 'Cukai Jalan & Insurans Kereta', target: 1500, months: 12, desc: 'Asing RM125/bln supaya tak terkejut bila tarikh tamat.' },
  { icon: '🌙', name: 'Persiapan Hari Raya', target: 2400, months: 10, desc: 'Duit raya, baju, kuih & kos balik kampung.' },
  { icon: '🔧', name: 'Servis & Tayar Kereta', target: 1200, months: 12, desc: 'Dana penyelenggaraan berkala tanpa usik gaji.' },
  { icon: '🎒', name: 'Kembali ke Sekolah', target: 1000, months: 10, desc: 'Yuran, buku & kelengkapan anak-anak.' },
  { icon: '🕋', name: 'Tabung Qurban / Umrah', target: 3600, months: 12, desc: 'Simpanan terancang penuh keberkatan.' },
  { icon: '✈️', name: 'Percutian Keluarga', target: 3000, months: 12, desc: 'Bercuti tenang tanpa hutang kad kredit.' },
];

// ======================================================================= 6. Contoh Notifikasi Bank Malaysia (Untuk Uji Parser)
export const SAMPLE_NOTIFS = [
  { bank: 'MAE', text: 'RM18.50 paid to ZUS COFFEE KLCC via DuitNow QR from MAE.' },
  { bank: 'TnG eWallet', text: 'Payment of RM34.90 to LOTUS STORES MALAYSIA successful.' },
  { bank: 'Maybank2u', text: 'You have received RM450.00 from AHMAD FARIS via DuitNow.' },
  { bank: 'CIMB OCTO', text: 'RM62.00 spent at PETRONAS STATION using CIMB Debit Card.' },
];
