/**
 * WangKu – backend Google Sheets (Google Apps Script)
 * ---------------------------------------------------
 * Pasang skrip ini dalam Google Sheet anda sendiri:
 *   Sheet > Extensions > Apps Script > tampal kod ini > Deploy > New deployment
 *   Type: Web app | Execute as: Me | Who has access: Anyone
 *
 * Keselamatan:
 *  - Kata laluan TIDAK pernah dihantar. App menghantar "authKey" (PBKDF2 150k
 *    lelaran di telefon), dan skrip ini menyimpan hash bergaram + berlelar sahaja.
 *  - Token sesi ditandatangani HMAC-SHA256 dengan rahsia rawak dalam Script Properties.
 *  - Pendaftaran ditutup selepas akaun pertama. Tambah e-mel lain melalui
 *    Script Properties: ALLOWED_EMAILS = a@gmail.com,b@gmail.com
 *  - 5 cubaan log masuk gagal = kunci 15 minit.
 *  - Teks yang bermula dengan = + - @ disimpan sebagai teks (elak formula injection).
 */

var APP_VERSION = 1;
var TOKEN_DAYS = 30;
var HASH_ROUNDS = 1500;

var USERS_TAB = 'Pengguna';
var META_TAB = 'Tetapan';

// Jadual data: nama tab -> kunci data app + lajur [kunci, jenis, label]
// jenis: s = teks, n = nombor, d = tarikh (YYYY-MM-DD), b = ya/tidak
var SCHEMA = {
  'Transaksi': { key: 'transactions', fields: [
    ['id', 's', 'ID'], ['date', 'd', 'Tarikh'], ['typeLabel', 's', 'Jenis'],
    ['groupLabel', 's', 'Kumpulan Bajet'], ['categoryName', 's', 'Kategori'],
    ['note', 's', 'Catatan'], ['accountName', 's', 'Akaun'], ['toAccountName', 's', 'Ke Akaun'],
    ['amount', 'n', 'Jumlah (RM)'], ['type', 's', 'type'], ['categoryId', 's', 'categoryId'],
    ['accountId', 's', 'accountId'], ['toAccountId', 's', 'toAccountId'], ['goalId', 's', 'goalId'],
    ['debtId', 's', 'debtId'], ['recurringId', 's', 'recurringId'], ['hasReceipt', 'b', 'Ada Resit'],
    ['createdAt', 's', 'createdAt']
  ]},
  'Akaun': { key: 'accounts', fields: [
    ['id', 's', 'ID'], ['name', 's', 'Nama Akaun'], ['type', 's', 'Jenis'], ['opening', 'n', 'Baki Pembukaan (RM)'],
    ['balance', 'n', 'Baki Semasa (RM)'], ['color', 's', 'Warna'], ['archived', 'b', 'Diarkib']
  ]},
  'Kategori': { key: 'categories', fields: [
    ['id', 's', 'ID'], ['name', 's', 'Kategori'], ['type', 's', 'Jenis'], ['group', 's', 'Kumpulan'],
    ['budget', 'n', 'Bajet Bulanan (RM)'], ['icon', 's', 'Ikon'], ['invest', 'b', 'Pelaburan'], ['system', 'b', 'Sistem'], ['archived', 'b', 'Diarkib']
  ]},
  'Berulang': { key: 'recurring', fields: [
    ['id', 's', 'ID'], ['name', 's', 'Nama'], ['type', 's', 'Jenis'], ['categoryId', 's', 'categoryId'],
    ['accountId', 's', 'accountId'], ['toAccountId', 's', 'toAccountId'], ['goalId', 's', 'goalId'], ['debtId', 's', 'debtId'],
    ['amount', 'n', 'Jumlah (RM)'], ['day', 'n', 'Hari Setiap Bulan'], ['active', 'b', 'Aktif'],
    ['startMonth', 's', 'Mula (YYYY-MM)'], ['lastRun', 's', 'Terakhir Dijana']
  ]},
  'Matlamat': { key: 'goals', fields: [
    ['id', 's', 'ID'], ['name', 's', 'Matlamat'], ['target', 'n', 'Sasaran (RM)'], ['initial', 'n', 'Simpanan Awal (RM)'],
    ['saved', 'n', 'Terkumpul (RM)'], ['deadline', 'd', 'Tarikh Sasaran'], ['icon', 's', 'Ikon']
  ]},
  'Hutang': { key: 'debts', fields: [
    ['id', 's', 'ID'], ['name', 's', 'Hutang'], ['kind', 's', 'Jenis'], ['startBalance', 'n', 'Baki Mula (RM)'],
    ['balance', 'n', 'Baki Semasa (RM)'], ['monthly', 'n', 'Ansuran Bulanan (RM)'], ['rate', 'n', 'Kadar Faedah (%/thn)']
  ]},
  'Aset': { key: 'assets', fields: [
    ['id', 's', 'ID'], ['name', 's', 'Aset'], ['kind', 's', 'Jenis'], ['value', 'n', 'Nilai (RM)'], ['updated', 'd', 'Dikemas kini']
  ]}
};

// ---------------------------------------------------------------- HTTP
function doGet() {
  return json_({ ok: true, app: 'WangKu', version: APP_VERSION });
}

function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    var fn = ACTIONS[req.action];
    if (!fn) throw new Error('Tindakan tidak sah');
    out = fn(req) || {};
    out.ok = true;
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return json_(out);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

var ACTIONS = {
  ping: function () { return { app: 'WangKu', version: APP_VERSION }; },
  register: register_,
  login: login_,
  pull: pull_,
  push: push_,
  changePassword: changePassword_
};

// ---------------------------------------------------------------- Auth
function cleanEmail_(e) {
  e = String(e || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error('E-mel tidak sah');
  return e;
}

function cleanAuth_(a) {
  a = String(a || '');
  if (!/^[0-9a-f]{64}$/.test(a)) throw new Error('Data log masuk tidak sah');
  return a;
}

function props_() { return PropertiesService.getScriptProperties(); }

function secret_() {
  var p = props_();
  var s = p.getProperty('TOKEN_SECRET');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    p.setProperty('TOKEN_SECRET', s);
  }
  return s;
}

function hash_(authKey, salt) {
  var h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + authKey, Utilities.Charset.UTF_8);
  var saltBytes = Utilities.newBlob(salt).getBytes();
  for (var i = 0; i < HASH_ROUNDS; i++) {
    h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, saltBytes.concat(h));
  }
  return Utilities.base64Encode(h);
}

function safeEq_(a, b) {
  a = String(a); b = String(b);
  var diff = a.length ^ b.length;
  for (var i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function sign_(payload) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret_()));
}

function makeToken_(email, ver) {
  var exp = Date.now() + TOKEN_DAYS * 864e5;
  var payload = email + '|' + exp + '|' + ver;
  return Utilities.base64EncodeWebSafe(payload) + '.' + sign_(payload);
}

function verifyToken_(token) {
  var parts = String(token || '').split('.');
  if (parts.length !== 2) throw new Error('SESI_TAMAT');
  var payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString();
  if (!safeEq_(sign_(payload), parts[1])) throw new Error('SESI_TAMAT');
  var bits = payload.split('|');
  if (Number(bits[1]) < Date.now()) throw new Error('SESI_TAMAT');
  var user = findUser_(bits[0]);
  if (!user || String(user.ver) !== bits[2]) throw new Error('SESI_TAMAT');
  return bits[0];
}

function usersSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(USERS_TAB);
  if (!sh) {
    sh = ss.insertSheet(USERS_TAB);
    sh.getRange(1, 1, 1, 6).setValues([['E-mel', 'Garam', 'Hash', 'Versi Token', 'Didaftar', 'Log Masuk Terakhir']])
      .setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function findUser_(email) {
  var sh = usersSheet_();
  var last = sh.getLastRow();
  if (last < 2) return null;
  var rows = sh.getRange(2, 1, last - 1, 6).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).toLowerCase() === email) {
      return { row: i + 2, email: email, salt: rows[i][1], hash: rows[i][2], ver: rows[i][3] || 1 };
    }
  }
  return null;
}

function userCount_() {
  return Math.max(0, usersSheet_().getLastRow() - 1);
}

function allowed_(email) {
  var list = String(props_().getProperty('ALLOWED_EMAILS') || '')
    .toLowerCase().split(/[,;\s]+/).filter(String);
  return list.indexOf(email) >= 0;
}

function throttle_(email, failed) {
  var c = CacheService.getScriptCache();
  var k = 'fail_' + email;
  var n = Number(c.get(k) || 0);
  if (failed === undefined) {
    if (n >= 5) throw new Error('Terlalu banyak cubaan. Cuba lagi selepas 15 minit.');
    return;
  }
  if (failed) c.put(k, String(n + 1), 900); else c.remove(k);
}

function register_(req) {
  var email = cleanEmail_(req.email);
  var auth = cleanAuth_(req.authKey);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (findUser_(email)) throw new Error('E-mel ini sudah didaftarkan. Sila log masuk.');
    if (userCount_() > 0 && !allowed_(email)) {
      throw new Error('Pendaftaran ditutup. Pemilik Sheet perlu tambah e-mel ini dalam ALLOWED_EMAILS.');
    }
    var salt = Utilities.getUuid();
    var now = new Date();
    usersSheet_().appendRow([email, salt, hash_(auth, salt), 1, now, now]);
    return { token: makeToken_(email, 1), email: email };
  } finally {
    lock.releaseLock();
  }
}

function login_(req) {
  var email = cleanEmail_(req.email);
  var auth = cleanAuth_(req.authKey);
  throttle_(email);
  var u = findUser_(email);
  if (!u || !safeEq_(hash_(auth, u.salt), u.hash)) {
    throttle_(email, true);
    throw new Error('E-mel atau kata laluan salah');
  }
  throttle_(email, false);
  usersSheet_().getRange(u.row, 6).setValue(new Date());
  var m = readMeta_(email);
  return { token: makeToken_(email, u.ver), email: email, rev: m.rev || 0 };
}

function changePassword_(req) {
  var email = verifyToken_(req.token);
  var oldA = cleanAuth_(req.oldAuthKey);
  var newA = cleanAuth_(req.newAuthKey);
  var u = findUser_(email);
  if (!safeEq_(hash_(oldA, u.salt), u.hash)) throw new Error('Kata laluan lama salah');
  var salt = Utilities.getUuid();
  var ver = Number(u.ver) + 1;
  usersSheet_().getRange(u.row, 2, 1, 3).setValues([[salt, hash_(newA, salt), ver]]);
  return { token: makeToken_(email, ver) };
}

// ---------------------------------------------------------------- Data
function metaSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(META_TAB);
  if (!sh) {
    sh = ss.insertSheet(META_TAB);
    sh.getRange(1, 1, 1, 4).setValues([['E-mel', 'Revisi', 'Dikemas kini', 'Tetapan (JSON)']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function readMeta_(email) {
  var sh = metaSheet_();
  var last = sh.getLastRow();
  if (last >= 2) {
    var rows = sh.getRange(2, 1, last - 1, 4).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0]).toLowerCase() === email) {
        var settings = {};
        try { settings = JSON.parse(rows[i][3] || '{}'); } catch (e) {}
        return { row: i + 2, rev: Number(rows[i][1]) || 0, settings: settings };
      }
    }
  }
  return { row: 0, rev: 0, settings: null };
}

function writeMeta_(email, rev, settings) {
  var sh = metaSheet_();
  var m = readMeta_(email);
  var row = [email, rev, new Date(), "'" + JSON.stringify(settings || {})];
  if (m.row) sh.getRange(m.row, 1, 1, 4).setValues([row]);
  else sh.appendRow(row);
}

function dataSheet_(ss, tab, def) {
  var sh = ss.getSheetByName(tab);
  var headers = ['E-mel'].concat(def.fields.map(function (f) { return f[2]; }));
  if (!sh) {
    sh = ss.insertSheet(tab);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#0E7C5A').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}

function toCell_(v, t) {
  if (v === undefined || v === null) return '';
  if (t === 'n') return Number(v) || 0;
  if (t === 'b') return v ? 'YA' : '';
  v = String(v);
  if (t === 'd') return v;
  // simpan sebagai teks literal: elak formula injection & tukaran automatik (cth "3/4" jadi tarikh)
  return v === '' ? '' : "'" + v;
}

function fromCell_(v, t, tz) {
  if (t === 'n') return Number(v) || 0;
  if (t === 'b') return String(v).toUpperCase() === 'YA' || v === true;
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : String(v);
}

function pull_(req) {
  var email = verifyToken_(req.token);
  var m = readMeta_(email);
  if (req.knownRev && Number(req.knownRev) === m.rev) return { unchanged: true, rev: m.rev };
  var ss = SpreadsheetApp.getActive();
  var tz = ss.getSpreadsheetTimeZone();
  var data = { settings: m.settings };
  Object.keys(SCHEMA).forEach(function (tab) {
    var def = SCHEMA[tab];
    var sh = ss.getSheetByName(tab);
    var list = [];
    if (sh && sh.getLastRow() > 1) {
      var n = def.fields.length + 1;
      var rows = sh.getRange(2, 1, sh.getLastRow() - 1, n).getValues();
      rows.forEach(function (r) {
        if (String(r[0]).toLowerCase() !== email) return;
        var o = {};
        def.fields.forEach(function (f, i) { o[f[0]] = fromCell_(r[i + 1], f[1], tz); });
        list.push(o);
      });
    }
    data[def.key] = list;
  });
  return { rev: m.rev, data: data, empty: m.rev === 0, sheetUrl: ss.getUrl() };
}

function push_(req) {
  var email = verifyToken_(req.token);
  var data = req.data || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var m = readMeta_(email);
    if (!req.force && m.rev && Number(req.baseRev || 0) !== m.rev) {
      return { conflict: true, rev: m.rev };
    }
    var ss = SpreadsheetApp.getActive();
    Object.keys(SCHEMA).forEach(function (tab) {
      var def = SCHEMA[tab];
      var sh = dataSheet_(ss, tab, def);
      var n = def.fields.length + 1;
      var last = sh.getLastRow();
      var rows = last > 1 ? sh.getRange(2, 1, last - 1, n).getValues() : [];
      rows = rows.filter(function (r) { return String(r[0]).toLowerCase() !== email && r[0] !== ''; });
      (data[def.key] || []).forEach(function (it) {
        rows.push([email].concat(def.fields.map(function (f) { return toCell_(it[f[0]], f[1]); })));
      });
      if (last > 1) sh.getRange(2, 1, last - 1, n).clearContent();
      if (rows.length) {
        var rng = sh.getRange(2, 1, rows.length, n);
        rng.setValues(rows);
      }
      def.fields.forEach(function (f, i) {
        if (f[1] === 'n') sh.getRange(2, i + 2, Math.max(rows.length, 1), 1).setNumberFormat('#,##0.00');
      });
    });
    var rev = Date.now();
    writeMeta_(email, rev, data.settings || {});
    return { rev: rev, sheetUrl: ss.getUrl() };
  } finally {
    lock.releaseLock();
  }
}
