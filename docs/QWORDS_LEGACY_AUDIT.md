# Audit kompatibilitas legacy Visitiga Media

Keputusan operator. Pertahankan `/smart-classroom/` dan `/uai/`. Arsipkan `/beta/`, `/brochure/`, `/info/`, dan `/lms/` ke direktori privat saat cutover. Kandidat build `QWORDS_LEGACY_APPS=smart-classroom,uai`. Inventaris dan konfigurasi subdomain yang sudah ada dipertahankan.

## Bukti yang tersedia

| Pemeriksaan | Hasil |
|---|---|
| Smart Classroom | Entry GET 200 tanpa redirect dan tanpa header CSP. HEAD 51/51 aset same-origin berhasil. Chromium menerima JS, CSS, gambar dan font. Sebagian request video belum selesai saat navigasi mencapai batas waktu. [Smart Room Simulation](https://visitigamedia.com/smart-classroom/) |
| UAI | Entry GET 200 tanpa redirect dan tanpa header CSP. Chromium menerima JS, CSS, gambar dan font serta dua respons media 206. Sebagian request video belum selesai saat navigasi mencapai batas waktu. [Smart ClassRoom](https://visitigamedia.com/uai/) |
| Referensi silang | HTML awal dan 178 URL yang diamati Chromium tidak menunjukkan request ke empat aplikasi inactive atau direktori WordPress. Rekaman mencakup pemuatan awal tanpa POST. Ketergantungan PHP, XHR saat interaksi, autentikasi, file include, alias, symlink dan akses nonpublik masih memerlukan pemeriksaan. |
| Subdomain | Resolusi DNS dari mesin audit menghasilkan NXDOMAIN untuk kedua nama. Tidak ada respons HTTPS yang bisa dibandingkan. Operator memeriksa vhost, document root atau symlink, akses DNS internal bila ada, dan baseline yang diharapkan tanpa perubahan konfigurasi. [Smartroom](https://smartroom.visitigamedia.com/) · [UAI](https://uai.visitigamedia.com/) |
| Aturan root di Apache lokal | Fixture kedua folder lolos PHP existing, nested rewrite, aset JS dan pembatasan backup; CSP Qwords tetap berlaku pada halaman baru. Ini menguji struktur aturan dan fallback, sementara eksekusi CloudLinux mod_lsapi memerlukan bukti dari Qwords. |

Bukti HTTP dan browser disimpan di `artifacts/legacy-compatibility-public.json`, `artifacts/legacy-compatibility-browser.json`, dan `artifacts/legacy-compatibility-recheck.log`.

## Checklist operator di Qwords

1. Di File Manager aktifkan **Show Hidden Files**. Catat document root kedua path serta kedua subdomain dari DirectAdmin. Inventarisasikan entry point, `.htaccess` child, `.user.ini`, aturan per-folder dan symlink/alias yang digunakan. Catat handler dan versi PHP baseline melalui panel atau probe privat sementara pada replika. Hindari publikasi `phpinfo()` atau konfigurasi yang memuat secret.
2. Pada salinan kedua aplikasi, cari path absolut dan relatif ke `beta`, `brochure`, `info`, `lms`, `wp-content`, `wp-includes` dan file shared di root. Periksa `require/include` PHP, `url(...)` CSS, `src` dan `href`, `fetch`/XHR, font, symlink, upload, dan DB. Jika ada referensi yang masih dibutuhkan, catat path dan pemiliknya. Tunda pemindahan folder sumber sampai dependensi tersedia secara aman dan diuji pada replika.
3. Bandingkan baseline dan replika dengan aturan root kandidat. Untuk setiap entry dan minimal satu deep link atau rute child yang sah, catat status, `Location`, MIME dan handler. Uji URL dengan dan tanpa trailing slash. Uji file PHP existing di jalur normal dan pastikan sumber PHP atau pesan error privat tidak tersaji.
4. Di DevTools aktifkan **Preserve log** dan nonaktifkan cache selama uji. Jalankan navigasi scene, pan/zoom, kontrol audio dan video, fullscreen, dan kontrol yang digunakan pengguna. Periksa JS/CSS, gambar, tile panorama, font, video Range, serta status dan isi respons API yang memang dipakai. Uji tindakan yang mengubah data hanya di replika terotorisasi.
5. Bandingkan header vhost sebelum dan setelah aturan root. CSP, Permissions-Policy, frame restriction, cache, dan Authorization untuk aplikasi legacy harus berperilaku sesuai baseline yang disetujui. Uji subdomain melalui akses yang semestinya. Simpan hasil DNS/vhost saat baseline tidak dapat diakses secara publik.
6. Uji bahwa halaman Qwords tetap mendapat CSP, file verifikasi Google dan token ACME yang sah dapat diakses, serta akses langsung ke dispatcher, file konfigurasi, backup dan arsip terblokir. Pertahankan perlindungan dotfile.
7. Lampirkan bukti Qwords bahwa hanya dispatcher hasil rewrite memakai PHP 8.4 dengan mod_lsapi, termasuk nilai PHP legacy sebelum/sesudah. Tetapkan `QWORDS_DISPATCHER_PHP84=true` hanya bila mekanisme tersebut telah terbukti. Jika Qwords menyediakan isolasi di level vhost untuk file dispatcher yang telah diverifikasi, catat pengaturannya dan biarkan opsi paket `false`.

Pengarsipan kedua tahap dan rollback dijelaskan di [runbook produksi](QWORDS_PRODUCTION_RELEASE.md).
