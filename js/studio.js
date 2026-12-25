// WangKu – Enjin Perancangan Kewangan Peribadi & Ciri Unik (Studio WangKu)
import * as M from './data.js';

// ======================================================================= 1. Safe-to-Spend Harian
export function safeToSpend(D, ym) {
  const st = M.monthStats(D, ym);
  const inc = st.income || D.settings.monthlyIncome || 0;
  const [y, m] = ym.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const isCur = ym === M.curMonth();
  const today = isCur ? new Date().getDate() : daysInMonth;
  const daysLeft = isCur ? Math.max(1, daysInMonth - today + 1) : 1;
  // Sasaran simpanan 20% dilindungi terlebih dahulu
  const protectedSavings = inc * 0.2;
  const spendableLimit = Math.max(0, inc - protectedSavings);
  const remaining = spendableLimit - st.expense;
  const perDay = inc ? remaining / daysLeft : 0;
  return { inc, daysInMonth, today, daysLeft, isCur, protectedSavings, spendableLimit, remaining, perDay };
}

// ======================================================================= 2. Penukar Kos Masa Kerja (Life-Energy)
export function hourlyRate(D, ym = M.curMonth()) {
  const st = M.monthStats(D, ym);
  const inc = st.income || D.settings.monthlyIncome || 0;
  const hrs = Number(D.settings.workHours) || 160;
  return inc > 0 ? inc / hrs : 0;
}

export function workHoursCost(D, amount, ym = M.curMonth()) {
  const rate = hourlyRate(D, ym);
  const amt = Number(amount) || 0;
  const future10y = amt * Math.pow(1 + 0.055, 10); // Anggaran pulangan ASB 5.5% setahun
  if (!rate || amt <= 0) return { rate, hours: 0, days: 0, future10y };
  const hours = amt / rate;
  const days = hours / 8;
  return { rate, hours, days, future10y };
}

// ======================================================================= 3. Co-Pilot Pintar (Nasihat 1 Ayat Empati)
export function copilotInsights(D, ym) {
  const H = M.health(D, ym);
  const st = H.st;
  const m = H.m;
  const sts = safeToSpend(D, ym);
  const insights = [];
  const beaten = (D.impulseVault || []).filter(x => x.status === 'skipped');
  const beatenSum = beaten.reduce((s, x) => s + (+x.price || 0), 0);

  if (!D.transactions.length) {
    return [{
      icon: '✨',
      tag: 'Mula Pantas',
      text: 'Taip transaksi pertama anda di bar pantas di atas (cth: "Gaji RM4500 Maybank" atau "Makan RM15 TnG"), atau cuba Data Demo untuk lihat kokpit penuh.',
    }];
  }

  if (sts.inc > 0 && sts.isCur) {
    if (sts.perDay > 0) {
      insights.push({
        icon: '🧭',
        tag: 'Baki Selamat Hari Ini',
        text: `Anda boleh belanja sehingga ${M.rm(sts.perDay)}/hari untuk baki ${sts.daysLeft} hari bulan ini sambil tetap melindungi sasaran simpanan 20%.`,
      });
    } else {
      insights.push({
        icon: '🛡️',
        tag: 'Mod Kawalan Lembut',
        text: `Perbelanjaan bulan ini sudah mencecah had 80% pendapatan. Cuba aktifkan cabaran "Hari Tanpa Belanja" di Studio untuk pulihkan aliran tunai.`,
      });
    }
  }

  if (isFinite(m.dsr) && m.dsr > 0.42) {
    insights.push({
      icon: '⚠️',
      tag: 'Panduan AKPK (DSR)',
      text: `Nisbah hutang anda (${M.pct(m.dsr)}) berada di zon merah (>42%). Semak Simulator Snowball vs Avalanche di tab Kekayaan untuk pelan susut hutang lebih pantas.`,
    });
  } else if (isFinite(m.savingsRate) && m.savingsRate >= 0.2) {
    insights.push({
      icon: '🚀',
      tag: 'Prestasi Cemerlang',
      text: `Tahniah! Kadar simpanan anda bulan ini ialah ${M.pct(m.savingsRate)} — melepasi penanda aras 20%. Teruskan momentum kekayaan anda!`,
    });
  }

  const targetMonths = D.settings.familyStatus === 'keluarga' ? 6 : 3;
  if (isFinite(m.emergency) && m.emergency < targetMonths) {
    const gap = Math.max(0, (targetMonths * m.avgExp) - m.liquid);
    insights.push({
      icon: '🆘',
      tag: 'Perisai Kecemasan',
      text: `Tabung kecemasan anda kini bertahan ${m.emergency.toFixed(1)} bulan. Tambah sekitar ${M.rm(gap, 0)} lagi dalam akaun cair (ASB/TH/Bank) untuk capai perisai ${targetMonths} bulan.`,
    });
  }

  if (beatenSum > 0) {
    insights.push({
      icon: '🧊',
      tag: 'Kemenangan Anti-Impuls',
      text: `Hebat! Peti Sejuk Impuls telah membantu anda menumpaskan ${beaten.length} pembelian impuls dan menyelamatkan ${M.rm(beatenSum, 0)}!`,
    });
  }

  if (!insights.length) {
    insights.push({
      icon: '💡',
      tag: 'Tip Perancangan',
      text: 'Rekod pendapatan bulanan anda supaya WangKu dapat mengira Skor Kesihatan, DSR AKPK dan Baki Selamat harian secara automatik.',
    });
  }
  return insights;
}

// ======================================================================= 4. Peta 6 Peringkat Perancangan Kewangan Peribadi
export function financialRoadmap(D, ym) {
  const H = M.health(D, ym);
  const st = H.st;
  const m = H.m;
  const emTarget = D.settings.familyStatus === 'keluarga' ? 6 : 3;
  const hasIncome = (st.income || D.settings.monthlyIncome || 0) > 0;
  const hasHighDebt = D.debts.some(d => M.debtBalance(D, d) > 0 && (+d.rate || 0) >= 10);
  const hasZakatOrTakaful = D.transactions.some(t => {
    const c = D.categories.find(x => x.id === t.categoryId);
    return c && /zakat|takaful|insurans/i.test(c.name);
  }) || D.assets.some(a => /kwsp/i.test(a.kind || a.name));

  const stages = [
    {
      n: 1,
      title: 'Kawal Aliran Tunai & Bajet',
      sub: 'Pendapatan melebihi belanja + mula jejak 50/30/20',
      done: hasIncome && st.net >= 0 && D.transactions.length >= 2,
      tip: 'Asas paling penting: pastikan duit masuk > duit keluar. Guna peraturan 50% Keperluan, 30% Kehendak, 20% Simpanan.',
      action: { label: 'Semak Bajet', nav: 'planner' },
    },
    {
      n: 2,
      title: 'Benteng Kecemasan Awal (1 Bulan)',
      sub: 'Simpanan tunai sekurang-kurangnya 1 bulan perbelanjaan asas',
      done: isFinite(m.emergency) && m.emergency >= 1,
      tip: 'Dana pantas di akaun bank/e-dompet supaya kecemasan kecil (tayar pancit, klinik) tidak memaksa guna kad kredit.',
      action: { label: 'Bina Matlamat', nav: 'wealth' },
    },
    {
      n: 3,
      title: 'Kawal Hutang Sihat (DSR ≤ 35%)',
      sub: 'Bebas hutang faedah tinggi (>10%) & patuhi zon selamat AKPK',
      done: hasIncome && (!isFinite(m.dsr) || m.dsr <= 0.35) && !hasHighDebt,
      tip: 'Garis panduan AKPK: pastikan jumlah ansuran hutang di bawah 35% gaji bersih. Langsaikan kad kredit / pinjaman peribadi dahulu.',
      action: { label: 'Strategi Hutang', nav: 'wealth' },
    },
    {
      n: 4,
      title: `Perisai Kecemasan Penuh (${emTarget}–${emTarget + 3} Bulan)`,
      sub: D.settings.familyStatus === 'keluarga' ? 'Berkeluarga: sasaran 6–9 bulan belanja asas' : 'Bujang: sasaran 3–6 bulan belanja asas',
      done: isFinite(m.emergency) && m.emergency >= emTarget,
      tip: 'Simpan di instrumen selamat & mudah cair seperti ASB, Tabung Haji, atau akaun simpanan berpulangan tinggi.',
      action: { label: 'Kira Sasaran', nav: 'planner' },
    },
    {
      n: 5,
      title: 'Kembangkan Kekayaan (Pelaburan ≥ 10%)',
      sub: 'Labur konsisten setiap bulan untuk kuasa faedah kompaun',
      done: isFinite(m.investRate) && m.investRate >= 0.1,
      tip: 'Biarkan wang bekerja untuk anda melalui ASB, Tabung Haji, Emas, Unit Amanah, ETF atau caruman sukarela KWSP i-Saraan.',
      action: { label: 'Kalkulator Kompaun', nav: 'planner' },
    },
    {
      n: 6,
      title: 'Perlindungan, Zakat & Persaraan',
      sub: 'Takaful/Insurans, penyucian harta (Zakat 2.5%) & dana hari tua',
      done: hasZakatOrTakaful && isFinite(m.savingsRate) && m.savingsRate >= 0.2,
      tip: 'Lindungi pendapatan dengan takaful asas, tunaikan zakat (juga beri rebat cukai LHDN!), dan pantau aset KWSP secara berkala.',
      action: { label: 'Kalkulator Zakat', nav: 'planner' },
    },
  ];

  const firstPending = stages.findIndex(s => !s.done);
  const currentIdx = firstPending === -1 ? stages.length - 1 : firstPending;
  const completedCount = stages.filter(s => s.done).length;
  return { stages, currentIdx, completedCount };
}

// ======================================================================= 5. Kalkulator Kompaun & Zakat & Strategi Hutang
export function compoundForecast(initial, monthly, ratePct, years) {
  const r = (Number(ratePct) || 0) / 100 / 12;
  const yrs = Math.max(1, Math.min(40, Math.round(years || 10)));
  let bal = Number(initial) || 0;
  let contrib = bal;
  const series = [{ year: 0, total: bal, contrib }];
  for (let y = 1; y <= yrs; y++) {
    for (let m = 0; m < 12; m++) {
      bal = bal * (1 + r) + (Number(monthly) || 0);
      contrib += Number(monthly) || 0;
    }
    series.push({ year: y, total: M.r2(bal), contrib: M.r2(contrib) });
  }
  const last = series[series.length - 1];
  return { total: last.total, contrib: last.contrib, profit: M.r2(last.total - last.contrib), series };
}

export function zakatCalc(monthlyIncome, liquidSavings, nisab = 29000) {
  const annualInc = (Number(monthlyIncome) || 0) * 12;
  const incEligible = annualInc >= nisab;
  const zakatIncomeYr = incEligible ? annualInc * 0.025 : 0;
  const zakatIncomeMo = zakatIncomeYr / 12;
  const savEligible = (Number(liquidSavings) || 0) >= nisab;
  const zakatSavings = savEligible ? (Number(liquidSavings) || 0) * 0.025 : 0;
  return { annualInc, nisab, incEligible, zakatIncomeYr, zakatIncomeMo, savEligible, zakatSavings, totalYr: zakatIncomeYr + zakatSavings };
}

export function debtStrategies(D, extraMonthly = 0) {
  const active = D.debts.map(d => ({
    id: d.id,
    name: d.name,
    bal: M.debtBalance(D, d),
    min: Math.max(1, Number(d.monthly) || 0),
    rate: Number(d.rate) || 0,
  })).filter(d => d.bal > 0);
  if (!active.length) return null;

  const sim = (mode, extra) => {
    const items = active.map(x => ({ ...x }));
    let months = 0, interest = 0;
    const order = [];
    while (items.some(x => x.bal > 0.01) && months < 480) {
      months++;
      let pool = extra;
      // kira faedah & bayaran minimum
      for (const d of items) {
        if (d.bal <= 0.01) { pool += d.min; continue; } // snowball/avalanche rollover!
        const i = d.bal * (d.rate / 100 / 12);
        interest += i;
        d.bal += i;
        const pay = Math.min(d.bal, d.min);
        d.bal -= pay;
        if (d.bal <= 0.01) { d.bal = 0; order.push({ name: d.name, month: months }); }
      }
      // agih lebihan ikut strategi
      const alive = items.filter(x => x.bal > 0.01);
      alive.sort((a, b) => mode === 'avalanche' ? (b.rate - a.rate || a.bal - b.bal) : (a.bal - b.bal || b.rate - a.rate));
      for (const d of alive) {
        if (pool <= 0.01) break;
        const pay = Math.min(d.bal, pool);
        d.bal -= pay;
        pool -= pay;
        if (d.bal <= 0.01) { d.bal = 0; order.push({ name: d.name, month: months }); }
      }
    }
    return { months, interest: M.r2(interest), order };
  };

  const baseline = sim('avalanche', 0);
  const snowball = sim('snowball', extraMonthly);
  const avalanche = sim('avalanche', extraMonthly);
  return { count: active.length, totalDebt: active.reduce((s, x) => s + x.bal, 0), baseline, snowball, avalanche };
}

// ======================================================================= 6. WangKu Wrapped & Persona Kewangan Bulanan
const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];

export function monthlyWrapped(D, ym) {
  const H = M.health(D, ym);
  const st = H.st;
  const m = H.m;
  const idx = M.indexes(D);
  const txs = D.transactions.filter(t => M.monthOf(t.date) === ym);
  const expTxs = txs.filter(t => t.type === 'expense');

  // Top kategori belanja
  let topCat = null, topAmt = 0;
  for (const [cid, val] of Object.entries(st.byCat)) {
    const c = idx.cat[cid];
    if (c && c.type === 'expense' && val > topAmt) { topAmt = val; topCat = c; }
  }

  // Hari paling tinggi berbelanja
  const byDay = [0, 0, 0, 0, 0, 0, 0];
  expTxs.forEach(t => {
    const d = new Date(t.date + 'T00:00:00');
    if (!isNaN(d)) byDay[d.getDay()] += +t.amount || 0;
  });
  let peakDayIdx = 0, peakDayAmt = 0;
  byDay.forEach((v, i) => { if (v > peakDayAmt) { peakDayAmt = v; peakDayIdx = i; } });

  // Persona Kewangan
  let persona = { icon: '🌱', title: 'Perintis Kewangan', badge: 'Fasa Mula', desc: 'Anda baru memulakan perjalanan mengawal setiap ringgit. Rekod lebih banyak transaksi untuk buka profil penuh!' };
  if (txs.length >= 3) {
    if (isFinite(m.investRate) && m.investRate >= 0.12 && isFinite(m.savingsRate) && m.savingsRate >= 0.25) {
      persona = { icon: '🚀', title: 'Pelabur Futuristik', badge: 'Top 5% Simpanan', desc: 'Disiplin luar biasa! Anda menggabungkan kadar simpanan tinggi dengan pelaburan konsisten untuk masa depan.' };
    } else if (H.total !== null && H.total >= 75) {
      persona = { icon: '🛡️', title: 'Arkitek Kekayaan', badge: 'Kesihatan Cemerlang', desc: 'Aliran tunai teratur, dana kecemasan kukuh dan hutang terkawal. Anda membina empayar kewangan dengan tenang.' };
    } else if (st.wants > st.needs * 0.65 && st.wants > 0) {
      persona = { icon: '☕', title: 'Penikmat Gaya Hidup', badge: 'Fokus Keseimbangan', desc: 'Anda gemar menikmati hasil titik peluh. Cuba guna Peti Sejuk Impuls 24 jam untuk seimbangkan kehendak dan simpanan.' };
    } else if (D.debts.some(d => M.debtBalance(D, d) > 0) && txs.some(t => t.debtId)) {
      persona = { icon: '🔥', title: 'Pejuang Bebas Hutang', badge: 'Fokus Pelunasan', desc: 'Setiap bayaran hutang bulan ini membawa anda selangkah lebih dekat kepada kebebasan kewangan sebenar.' };
    } else if (isFinite(m.savingsRate) && m.savingsRate >= 0.1) {
      persona = { icon: '⚖️', title: 'Pengemudi Seimbang', badge: 'Stabil & Terkawal', desc: 'Pengurusan keperluan dan kehendak anda seimbang. Tingkatkan simpanan sedikit lagi untuk capai zon Cemerlang!' };
    } else {
      persona = { icon: '🧭', title: 'Peneroka Aliran Tunai', badge: 'Membina Tabiat', desc: 'Langkah pertama ialah kesedaran. Dengan menjejak perbelanjaan secara konsisten, anda sudah lebih ke hadapan daripada majoriti.' };
    }
  }

  const beatenAmt = (D.impulseVault || []).filter(x => x.status === 'skipped').reduce((s, x) => s + (+x.price || 0), 0);
  const [y, mo] = ym.split('-').map(Number);
  const daysPassed = ym === M.curMonth() ? Math.max(1, new Date().getDate()) : new Date(y, mo, 0).getDate();

  return {
    persona,
    topCat: topCat ? `${topCat.icon} ${topCat.name}` : 'Belum ada',
    topAmt,
    peakDay: peakDayAmt > 0 ? HARI[peakDayIdx] : '—',
    peakDayAmt,
    avgDaily: st.expense / daysPassed,
    txCount: txs.length,
    savingsRate: m.savingsRate,
    beatenAmt,
    score: H.total,
  };
}

// ======================================================================= 7. Sistem Gamifikasi (XP, Level, Streak, Lencana)
export function gamification(D, ym) {
  const H = M.health(D, ym);
  const txCount = D.transactions.length;
  const beaten = (D.impulseVault || []).filter(x => x.status === 'skipped');
  const rm10Count = (D.challenges?.rm10 || []).length;
  const noSpendCount = (D.challenges?.noSpend || []).length;

  // Kira streak hari unik berterusan atau aktif 7 hari terakhir
  const dates = [...new Set(D.transactions.map(t => t.date))].sort().reverse();
  let streak = 0;
  if (dates.length) {
    const today = new Date(M.todayISO() + 'T00:00:00');
    let cursor = new Date(today);
    const set = new Set(dates);
    if (!set.has(M.todayISO())) cursor.setDate(cursor.getDate() - 1);
    while (true) {
      const iso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
      if (set.has(iso)) { streak++; cursor.setDate(cursor.getDate() - 1); } else break;
    }
  }

  let xp = txCount * 15 + D.goals.length * 40 + beaten.length * 60 + rm10Count * 20 + noSpendCount * 25;
  if (H.total && H.total >= 60) xp += 100;
  if (H.total && H.total >= 80) xp += 150;
  if (D.assets.length) xp += 40;

  const RANKS = [
    { lv: 1, min: 0, name: 'Perintis', icon: '🌱' },
    { lv: 2, min: 150, name: 'Pengawal Tunai', icon: '⚡' },
    { lv: 3, min: 400, name: 'Strategis Bajet', icon: '🧭' },
    { lv: 4, min: 800, name: 'Arkitek Kekayaan', icon: '🛡️' },
    { lv: 5, min: 1400, name: 'Kapten Kewangan', icon: '🚀' },
    { lv: 6, min: 2200, name: 'Titan Kewangan', icon: '💎' },
  ];
  let rank = RANKS[0], next = RANKS[1];
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].min) { rank = RANKS[i]; next = RANKS[i + 1] || null; }
  }
  const pctNext = next ? Math.min(100, ((xp - rank.min) / (next.min - rank.min)) * 100) : 100;

  const badges = [
    { id: 'first', icon: '⚡', name: 'Langkah Pertama', desc: 'Rekod transaksi pertama', ok: txCount >= 1 },
    { id: 'saver', icon: '🏦', name: 'Juara 20%', desc: 'Kadar simpanan ≥ 20%', ok: isFinite(H.m.savingsRate) && H.m.savingsRate >= 0.2 },
    { id: 'shield', icon: '🛡️', name: 'Perisai 3 Bulan', desc: 'Dana kecemasan ≥ 3 bln', ok: isFinite(H.m.emergency) && H.m.emergency >= 3 },
    { id: 'cool', icon: '🧊', name: 'Tumpas Impuls', desc: 'Elak beli impuls 1×', ok: beaten.length >= 1 },
    { id: 'chal', icon: '🎯', name: 'Pemburu Tabung', desc: '5 petak cabaran siap', ok: (rm10Count + noSpendCount) >= 5 },
    { id: 'wealth', icon: '💎', name: 'Skor Cemerlang', desc: 'Skor kesihatan ≥ 80', ok: (H.total || 0) >= 80 },
  ];

  return { xp, rank, next, pctNext, streak, badges, beatenCount: beaten.length, beatenSum: beaten.reduce((s, x) => s + (+x.price || 0), 0) };
}

// ======================================================================= 8. Data Demo Realistik Malaysia (1-Klik)
export function demoData(email = '') {
  const D = M.defaultData(email);
  D.settings.name = 'Ikhwan';
  D.settings.monthlyIncome = 5200;
  D.settings.workHours = 160;
  D.settings.familyStatus = 'bujang';
  D.settings.theme = 'aurora';

  const accBy = n => D.accounts.find(a => a.name.toLowerCase().includes(n))?.id || D.accounts[0].id;
  const catBy = n => D.categories.find(c => c.name.toLowerCase().includes(n))?.id || D.categories[0].id;

  const mbb = accBy('maybank'), tng = accBy('tng'), mae = accBy('mae'), asb = accBy('asb'), cash = accBy('tunai');
  D.accounts.find(a => a.id === mbb).opening = 4800;
  D.accounts.find(a => a.id === tng).opening = 320;
  D.accounts.find(a => a.id === mae).opening = 950;
  D.accounts.find(a => a.id === asb).opening = 9500;
  D.accounts.find(a => a.id === cash).opening = 250;

  // Matlamat
  const gEm = { id: M.uid(), icon: '🆘', name: 'Tabung Kecemasan (6 Bln)', target: 15000, initial: 9500, deadline: M.addMonths(M.curMonth(), 10) + '-01' };
  const gUmrah = { id: M.uid(), icon: '🕋', name: 'Tabung Umrah / Percutian', target: 8500, initial: 2400, deadline: M.addMonths(M.curMonth(), 14) + '-01' };
  D.goals = [gEm, gUmrah];

  // Hutang (untuk tunjuk perbandingan Snowball vs Avalanche!)
  const dCC = { id: M.uid(), name: 'Kad Kredit Maybank', kind: 'Kad Kredit', startBalance: 2400, monthly: 300, rate: 17.5 };
  const dPT = { id: M.uid(), name: 'PTPTN', kind: 'PTPTN', startBalance: 14500, monthly: 210, rate: 1 };
  const dCar = { id: M.uid(), name: 'Pinjaman Kereta Perodua', kind: 'Pinjaman Kereta', startBalance: 28000, monthly: 620, rate: 3.1 };
  D.debts = [dCC, dPT, dCar];

  // Aset
  D.assets = [
    { id: M.uid(), name: 'KWSP (Akaun Persaraan + Sejahtera)', kind: 'KWSP', value: 42800, updated: M.todayISO() },
    { id: M.uid(), name: 'Emas Public Gold (10g)', kind: 'Emas', value: 4350, updated: M.todayISO() },
  ];

  // Transaksi 3 bulan (termasuk bulan semasa)
  const ym = M.curMonth();
  const ym1 = M.addMonths(ym, -1);
  const ym2 = M.addMonths(ym, -2);
  const mk = (date, type, catKey, accId, amount, note, extra = {}) => ({
    id: M.uid(), date, type, categoryId: catBy(catKey), accountId: accId, toAccountId: extra.to || '',
    amount, note, goalId: extra.goalId || '', debtId: extra.debtId || '', createdAt: Date.now() - Math.floor(Math.random() * 999999),
  });

  const addMonth = (m, mul = 1) => [
    mk(`${m}-01`, 'income', 'gaji', mbb, 5200, 'Gaji Bulanan'),
    mk(`${m}-02`, 'expense', 'sewa', mbb, 1100, 'Sewa Rumah'),
    mk(`${m}-03`, 'expense', 'ansuran kereta', mbb, 620, 'Ansuran Kereta', { debtId: dCar.id }),
    mk(`${m}-04`, 'expense', 'bil elektrik', mbb, Math.round(118 * mul), 'TNB & Air Selangor'),
    mk(`${m}-04`, 'expense', 'internet', mbb, 119, 'Unifi & CelcomDigi'),
    mk(`${m}-05`, 'saving', 'pelaburan', mbb, 650, 'Simpanan ASB Bulanan', { to: asb }),
    mk(`${m}-05`, 'saving', 'tabung kecemasan', mbb, 400, 'Topup Tabung Kecemasan', { to: mae, goalId: gEm.id }),
    mk(`${m}-06`, 'expense', 'barang dapur', tng, Math.round(340 * mul), 'Groceri Lotus & Speedmart'),
    mk(`${m}-07`, 'expense', 'takaful', mbb, 180, 'Takaful Perubatan'),
    mk(`${m}-08`, 'expense', 'petrol', tng, Math.round(210 * mul), 'Petronas & Tol RFID'),
    mk(`${m}-09`, 'expense', 'makan & minum', tng, Math.round(290 * mul), 'Makan Harian Pejabat'),
    mk(`${m}-10`, 'expense', 'hutang tambahan', mbb, 300, 'Bayar Kad Kredit', { debtId: dCC.id }),
    mk(`${m}-10`, 'expense', 'hutang tambahan', mbb, 210, 'Bayaran PTPTN', { debtId: dPT.id }),
    mk(`${m}-11`, 'expense', 'makan luar', mae, Math.round(145 * mul), 'Zus Coffee & Dinner Kafe'),
    mk(`${m}-12`, 'expense', 'langganan', mae, 54, 'Spotify & Cloud Storage'),
    mk(`${m}-13`, 'expense', 'zakat', mbb, 130, 'Zakat Pendapatan Bulanan'),
    mk(`${m}-14`, 'expense', 'membeli-belah', tng, Math.round(165 * mul), 'Keperluan Rumah Shopee'),
  ];

  const dAgo = n => {
    const dt = new Date(M.todayISO() + 'T00:00:00');
    dt.setDate(dt.getDate() - n);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };

  D.transactions = [
    ...addMonth(ym2, 0.96),
    ...addMonth(ym1, 1.05),
    ...addMonth(ym, 0.92),
    mk(`${ym}-15`, 'income', 'sampingan', mae, 450, 'Projek Reka Bentuk Bebas'),
    mk(dAgo(2), 'expense', 'makan & minum', tng, 14.5, 'Nasi Campur & Teh O Ais'),
    mk(dAgo(1), 'expense', 'petrol', tng, 50, 'Isi Minyak RON95'),
    mk(dAgo(0), 'saving', 'tabung khas', mbb, 250, 'Tabung Umrah', { to: asb, goalId: gUmrah.id }),
  ];

  // Peti Sejuk Impuls (1 sedang disejukkan, 1 sudah berjaya ditumpaskan!)
  D.impulseVault = [
    {
      id: M.uid(),
      name: 'Fon Kepala ANC Tanpa Wayar',
      price: 499,
      reason: 'Nampak promosi kilat di Shopee',
      createdAt: Date.now() - 10 * 3600 * 1000,
      coolHours: 24,
      status: 'cooling',
    },
    {
      id: M.uid(),
      name: 'Kasut Larian Edisi Terhad',
      price: 380,
      reason: 'Rasa teringin selepas tengok iklan',
      createdAt: Date.now() - 52 * 3600 * 1000,
      coolHours: 24,
      status: 'skipped',
    },
  ];

  // Cabaran aktif
  D.challenges = {
    rm10: [1, 2, 3, 4, 5, 6, 7],
    noSpend: [1, 2, 3, 4],
  };

  // Transaksi berulang (untuk Radar Bil & Langganan Akan Datang)
  const dayIn = n => {
    const dt = new Date(M.todayISO() + 'T00:00:00');
    dt.setDate(dt.getDate() + n);
    return dt.getDate();
  };
  D.recurring = [
    { id: M.uid(), name: 'Unifi & CelcomDigi', type: 'expense', amount: 119, day: dayIn(2), categoryId: catBy('internet'), accountId: mbb, active: true, startMonth: ym, lastRun: ym },
    { id: M.uid(), name: 'Takaful Perubatan', type: 'expense', amount: 180, day: dayIn(5), categoryId: catBy('takaful'), accountId: mbb, active: true, startMonth: ym, lastRun: ym },
    { id: M.uid(), name: 'Spotify & Cloud Storage', type: 'expense', amount: 54, day: dayIn(9), categoryId: catBy('langganan'), accountId: mae, active: true, startMonth: ym, lastRun: ym },
    { id: M.uid(), name: 'Sewa Rumah', type: 'expense', amount: 1100, day: dayIn(7), categoryId: catBy('sewa'), accountId: mbb, active: true, startMonth: ym, lastRun: ym },
  ];

  // Contoh Peti Masuk Auto (dari notifikasi bank)
  D.inbox = [
    {
      id: M.uid(),
      date: M.todayISO(),
      type: 'expense',
      amount: 16.9,
      note: 'ZUS COFFEE KLCC',
      accountId: mae,
      toAccountId: '',
      categoryId: catBy('makan luar'),
      source: 'MAE (Auto)',
      raw: 'RM16.90 paid to ZUS COFFEE KLCC via DuitNow QR from MAE.',
      createdAt: Date.now() - 1800000,
    },
    {
      id: M.uid(),
      date: M.todayISO(),
      type: 'expense',
      amount: 32.5,
      note: '99 SPEEDMART',
      accountId: tng,
      toAccountId: '',
      categoryId: catBy('barang dapur'),
      source: 'TnG eWallet (Auto)',
      raw: 'Payment of RM32.50 to 99 SPEEDMART successful.',
      createdAt: Date.now() - 600000,
    },
  ];

  return D;
}
