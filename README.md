# WangKu – PWA Penjejak Kewangan Peribadi (RM)

App web statik (HTML/CSS/JS tanpa framework) + backend Google Sheets (Apps Script).

## Struktur
- `index.html`, `css/app.css`, `js/app.js` (UI), `js/data.js` (pengiraan & input pantas), `js/vault.js` (penyulitan AES-GCM)
- `sw.js`, `manifest.webmanifest`, `icons/` – PWA (boleh dipasang, berfungsi luar talian)
- `apps-script/Code.gs` – tampal dalam Google Sheet anda (Extensions → Apps Script)
- `panduan.html` – panduan setup langkah demi langkah

## Hosting (perlu HTTPS untuk PWA)
Pilihan percuma: GitHub Pages, Netlify Drop (seret folder ini), Cloudflare Pages, atau Vercel.
Muat naik kandungan folder ini apa adanya — tiada langkah build.

## Keselamatan ringkas
- Data dalam peranti: AES-256-GCM, kunci dibalut PBKDF2-SHA256 (310k lelaran) dari kata laluan / PIN.
- Pelayan menerima kunci terbitan (PBKDF2 150k), bukan kata laluan; disimpan sebagai hash bergaram.
- Token sesi HMAC-SHA256, tamat 30 hari, batal apabila kata laluan ditukar.
- Pendaftaran ditutup selepas pengguna pertama (tambah `ALLOWED_EMAILS` dalam Script Properties).
- 5 log masuk gagal → sekat 15 minit. Kunci automatik selepas tidak aktif.
