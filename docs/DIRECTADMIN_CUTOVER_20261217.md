# Cutover dan rollback melalui DirectAdmin

**17 Desember 2026 · Tahan deployment.** Gunakan runbook ini sesudah persetujuan tertulis atas snapshot, konten, konfigurasi dan jendela perubahan. Arsip berlabel CANDIDATE-NO-GO hanya untuk uji lokal. [Laporan dan bukti](RELEASE_AUDIT_20261217.md) memuat kondisi awal. Instruksi lama tentang cPanel, arsip LMS, dan impor 003 tidak berlaku untuk cutover ini.

## 1. Sebelum menjadwalkan perubahan

- [ ] Di DirectAdmin, cek Domain Setup, Subdomain Management dan File Manager dengan dotfiles terlihat. Catat path aktual document root HTTP/HTTPS, target symlink private_html, vhost, owner, mode, handler PHP, aturan rewrite serta direktori bersama untuk domain utama, www, LMS, UAI dan Smartroom. Jangan memakai path cPanel lama sebagai asumsi.
- [ ] Cek A dan AAAA dari dua resolver publik. Cocokkan A dengan 103.28.12.221 dan rute IPv6 dengan Qwords. Cek rantai sertifikat tepercaya, nama host, masa berlaku dan SNI pada setiap host lewat koneksi biasa tanpa mengabaikan error TLS. Uji HTTP ke HTTPS, www ke apex, halaman depan, deep link dan aset tiap aplikasi. Minta Qwords menyelesaikan error TLS sebelum cutover. Jangan mengubah DNS untuk swap file.
- [ ] Minta bukti PHP 8.4 pada **dispatcher setelah rewrite internal** lewat pengaturan domain dan probe terbatas di replika Qwords, tanpa phpinfo publik. Verifikasi pdo_mysql, dom, libxml, mbstring, fileinfo, json, session, openssl, GD untuk gambar, open_basedir, storage, Authorization serta batas upload. Minimum kode 8.2. PHP CLI dan header WordPress bukan bukti PHP dispatcher. Bandingkan versi legacy sebelum dan sesudah. Gunakan handler bawaan bila terbukti sesuai. Hanya aktifkan QWORDS_DISPATCHER_PHP84=true setelah handler khusus disetujui dan diuji Qwords. Bangun ulang bila berubah.
- [ ] Uji .htaccess pada stack aktual termasuk RewriteOptions InheritDownBefore, END, mod_headers, CSP, Authorization, ACME dan child rules. Jika provider memakai proxy atau Nginx, pastikan aturan akses ekuivalen berlaku sebelum file dilayani. Tahan jika PHP terlihat sebagai teks, file privat dapat dibaca, child app terganggu atau terjadi 5xx.
- [ ] Pastikan LMS, UAI, Smartroom punya root dan dependensi yang diketahui. Kandidat hanya mengecualikan path smart-classroom dan uai. Jangan arsipkan lms atau folder lain berdasarkan catatan lama. Jika LMS berbagi root, verifikasi dengan Qwords apakah perlu pengecualian path, lalu bangun dan uji ulang. Pertahankan seluruh root subdomain, symlink, nested .htaccess, .user.ini, file provider, .well-known/acme-challenge, HTML verifikasi Search Console serta alias yang sah. Set QWORDS_GOOGLE_VERIFICATION sesuai nama sebenarnya bila dibutuhkan.
- [ ] Minta ekspor publik terbaru yang disetujui dan bukti read-only kecocokan CMS target. Cocokkan versi 1–3, ID, slug, waktu revisi, isi ID/EN, media fisik dan site_media, relasi serta daftar URL. Lima News pada target berbeda dari 64 dalam kandidat. Jika perlu ETL, tangani sebagai perubahan data terpisah dengan persetujuan dan rollback sendiri. Jangan jalankan 001–003, seed, apply.sql atau rollback.sql sebagai bagian deployment aplikasi.
- [ ] Tutup keputusan URL lama dan bahasa sumber. Verifikasi ulang semua mapping GET/HEAD, metadata, fallback, dan file media pada replika berisi data yang disetujui. Catat hash ekspor, mapping, media, revisi kode, hasil tes dan penanggung jawab.

## 2. Buat ulang paket yang disetujui

Gunakan salinan kerja baru dan kosongkan variabel API eksternal. Packaging mengganti direktori output artifacts/qwords. Jangan jalankan di direktori yang berisi hasil lain yang perlu dipertahankan. Sesuaikan pengaturan legacy, handler dan verifikasi Google dengan bukti hosting. Contoh ini memakai konfigurasi kandidat. Hentikan setiap kali exit code bukan nol.

```powershell
$env:VITE_SITE_URL = 'https://visitigamedia.com'
$env:QWORDS_STAGING = 'false'
$env:QWORDS_ALLOW_OFFLINE = 'false'
$env:QWORDS_CONTENT_EXPORT = 'artifacts/qwords-content-export.json'
$env:QWORDS_LEGACY_APPS = 'smart-classroom,uai'
$env:QWORDS_DISPATCHER_PHP84 = 'false'
$env:BUILD_OUTPUT_DIR = 'dist-qwords'
Get-FileHash $env:QWORDS_CONTENT_EXPORT -Algorithm SHA256
npm.cmd run build:qwords
npm.cmd run budget
npm.cmd run package:qwords
npm.cmd run validate:qwords-redirects -- docs/wordpress-redirects.json artifacts/qwords
npm.cmd run verify:qwords -- artifacts/qwords-production.zip
Get-FileHash artifacts/qwords-production.zip -Algorithm SHA256
```

Ulangi suite pada [laporan](RELEASE_AUDIT_20261217.md). Cocokkan hash dengan report, manifest dan paket setelah transfer. Uji ZIP sebenarnya pada replika terisolasi. Sertakan mapping JSON yang sudah disetujui sebagai file privat terpisah. Jangan mengunggah direktori audit atau seluruh artifacts.

## 3. Backup terakhir dan persiapan privat

1. Tetapkan operator, pencatat dan pengambil keputusan rollback. Bekukan edit CMS, WordPress, upload dan penulisan formulir selama swap dengan mekanisme maintenance yang sudah diuji. Catat waktu mulai dan cara merekonsiliasi data masuk.
2. Buat backup terakhir melalui DirectAdmin dan ekspor terpisah database WordPress dan CMS. Simpan di luar semua webroot, unduh, cek SHA-256 serta uji pemulihan di lingkungan terisolasi. Sertakan private config, storage, cron, file tersembunyi, konfigurasi PHP dan symlink. Catat path asal dan tujuan setiap perpindahan.
3. Verifikasi kapasitas disk dan inode aktual untuk ZIP, hasil ekstraksi, salinan rollback WordPress dan aplikasi, media, log dan sesi. Di File Manager unggah **hanya ZIP final yang disetujui** ke folder privat deployment-production/<rilis>/ di luar semua root. Ekstrak ke folder kosong dan periksa manifest, .htaccess serta pemilik file.
4. Pasang qwords-private/ sebagai sibling langsung dari root publik sesuai server/qwords/entry.php. Jika struktur ini tidak aman pada akun DirectAdmin, hentikan dan mintakan layout yang didukung. Simpan manifest, ZIP dan rollback secara privat. Pertahankan config.php server dan visitiga-data/{media,documents,sessions} di luar semua root. Jangan mengganti config.php dengan file contoh.
5. Cocokkan site_url=https://visitigamedia.com, staging=false, db.name=visitiga_webcms_prod dan path privat. Pertahankan secret server, deepl_auth_key kosong dan translationEnabled=false. Pastikan migration_routes memuat qwords-private/wordpress-redirects.json sesuai [contoh](qwords-production.config.example.php). Jangan mengaktifkan HSTS sebelum HTTPS tervalidasi. Pastikan konfigurasi dan SQL tidak bisa diunduh.

## 4. Swap terkontrol

1. Pertahankan halaman maintenance sampai smoke test lulus. Bila Qwords mendukung pergantian root terisolasi dan seluruh sibling privat serta vhost telah diuji, arahkan hanya root domain utama ke public_html rilis. Simpan path lama untuk rollback.
2. Jika memakai root tetap, pindahkan hanya file WordPress yang teridentifikasi ke rollback-wordpress/<rilis>/ privat pada filesystem yang sama. Simpan wp-admin/, wp-includes/, wp-content/ lengkap dengan uploads, themes dan plugins, wp-config.php, index.php, wp-*.php, xmlrpc.php, .htaccess serta robots/sitemap dan file root lain milik WordPress. Periksa juga wp-config.php satu tingkat di atas root. Jangan memindahkan file bersama atau mengganti seluruh root secara membabi buta. Simpan aturan provider dan daftar konflik.
3. Pasang pasangan backend dan public_html sesuai manifest. Aktifkan .htaccess yang sudah diuji paling akhir. Pertahankan izin minimum dan path semua subdomain. Purge cache yang relevan tanpa mengubah DNS.

## 5. Smoke test dan SEO setelah go-live

- [ ] Uji apex, www, IPv4 dan IPv6 yang aktif. Periksa /id/, /en/, hero enam slide, navigasi, produk, layanan, News, Portfolio, galeri, kontak dan gambar di desktop serta mobile. Pastikan API /api/ same-origin, tidak ada CSP error dan konten sama dengan ekspor yang disetujui.
- [ ] Periksa admin noindex, login/logout akun uji, cookie Secure/HttpOnly/SameSite, proteksi anonim, session dan status penerjemahan. Gunakan replika untuk uji tulis, upload, formulir dan ganti slug. Pastikan akses langsung ke konfigurasi, SQL, backup, log dan dispatcher ditolak tanpa membocorkan isi.
- [ ] Periksa LMS, UAI, Smartroom, child rewrite, sesi, media, video, ACME dan file verifikasi. Periksa 5xx, log PHP, 404, latency dan kapasitas. Buka akses publik hanya jika pemeriksaan kritis lulus.
- [ ] Verifikasi robots.txt, sitemap.xml aktual, canonical tunggal, hreflang timbal balik, Open Graph, JSON-LD, noindex fallback dan tidak ada origin staging. Jalankan ulang seluruh URL lama dengan GET/HEAD, cek satu 301 ke 200 dan tujuan semantik. Setelah persetujuan, kirim sitemap melalui Search Console dan pantau 404, pengindeksan dan trafik pada hari pertama, berikutnya dan seminggu kemudian.

## 6. Rollback cepat

Jika muncul 5xx luas, PHP terbuka sebagai teks, data salah, kegagalan akses privat, login, subdomain atau redirect kritis, hentikan pembukaan trafik. Bekukan penulisan, catat waktu dan simpan log, submission serta perubahan CMS baru. Bila terjadi paparan rahasia, isolasi layanan dan eskalasikan penanganan insiden.

Kembalikan root lama atau pindahkan hanya file baru sesuai manifest ke karantina privat dan kembalikan WordPress dari daftar path. Pulihkan handler PHP, izin, cron, dotfiles dan .htaccess lama terakhir. Jangan menimpa database, upload, data CMS maupun submission baru. Jangan menjalankan rollback skema. Purge cache, uji homepage WordPress, permalink, media, login, HTTPS serta ketiga subdomain. Buka trafik setelah lulus dan rekonsiliasi penulisan selama jendela perubahan secara terpisah. Simpan kedua versi dan backup sampai periode rollback berakhir.
