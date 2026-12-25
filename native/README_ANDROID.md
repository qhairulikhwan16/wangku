# WangKu 2.2 — App Android Natif (Capacitor)

Folder ini membungkus **WangKu 2.2** menjadi aplikasi Android sebenar (`.apk` / `.aab`) dengan ciri natif yang tidak boleh dibuat oleh pelayar biasa:

- **📱 Auto-Baca Notifikasi Bank Natif (`BankNotificationListener.kt`)** — membaca notifikasi **MAE, Maybank2u, CIMB OCTO, TnG eWallet, GXBank, Boost, Bank Islam, RHB, Public Bank, GrabPay & ShopeePay** **100% di dalam telefon (luar talian)** tanpa perlu MacroDroid!
- **🛡️ Penapis Anti-OTP / Anti-TAC / Anti-CVV Terbina** — menyekat serta-merta sebarang kod keselamatan daripada disimpan.
- **🚫 Anti-Screenshot & Kabur *Recent Apps* (`FLAG_SECURE`)** — melalui `WangKuSecurityPlugin.kt`.
- **👆 Sokongan Biometrik (`USE_BIOMETRIC`)** + Peti Besi **AES-256-GCM (PBKDF2 310k)**.

---

## Cara 1: Bina `.apk` Terus Di Awan GitHub (PALING MUDAH — Tanpa Android Studio!)
1. Buka repositori GitHub anda: `https://github.com/qhairulikhwan16/wangku`
2. Klik tab **Actions** → pilih workflow **"Build WangKu Android APK"**.
3. Klik butang **"Run workflow"** (sebelah kanan) → tunggu ~3 minit.
4. Setelah selesai (tanda hijau ✓), klik larian tersebut dan muat turun fail **`WangKu-Android-APK`** di bahagian **Artifacts**.
5. Pindahkan `app-debug.apk` ke telefon Android anda dan pasang!
6. Selepas pasang, buka **WangKu → Automasi Bank → Tetapan Akses** dan hidupkan suis **WangKu Auto Bank** di tetapan Android.

---

## Cara 2: Bina Sendiri Di Komputer / Untuk Terbit ke Google Play Store (`.aab`)
Keperluan: **Node.js (v20+)** dan **Android Studio**.

```bash
cd native
npm install
npm run prepare:web
npx cap add android
npm run prepare:android
npx cap sync android
npx cap open android
```

Dalam Android Studio:
- Untuk ujian di telefon: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
- Untuk terbit ke Google Play Store: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**.
