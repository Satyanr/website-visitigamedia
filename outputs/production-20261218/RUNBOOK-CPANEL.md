# Cutover visitigamedia.com di cPanel Qwords

**18 Desember 2026 · Hanya untuk operator setelah persetujuan manual.** ZIP lulus di lokal. WordPress masih live. Belum ada bukti document root dan isolasi PHP dari cPanel baru. Tahan cutover sampai bagian 1 dan rencana rollback disetujui. Panduan ini menggantikan asumsi DirectAdmin untuk rilis ini.

## 1. Rekam kondisi awal dan pastikan ruang lingkup

1. Dapatkan konfirmasi resmi Qwords bahwa migrasi selesai. Catat operator, waktu WIB, jendela perubahan, akses pemulihan dan pihak yang berwenang menghentikan cutover. Pastikan cadangan WordPress lengkap termasuk database WP, dotfiles, konfigurasi, serta backup CMS sebelum dan sesudah impor tersedia dan dapat dipulihkan di luar webroot.
2. Buka [cPanel → Domains](https://docs.cpanel.net/cpanel/domains/domains/). Catat **Document Root** untuk apex dan setiap domain terkait. Di File Manager → Settings aktifkan **Show Hidden Files**. Cocokkan lokasi fisik dengan realpath, target symlink, pemilik, izin dan konfigurasi virtual host HTTP serta HTTPS dari Qwords. Konfirmasikan alias www. Periksa kecocokan dengan file statis WordPress yang sudah ada. Jangan menyimpulkan lokasi dari nama folder dalam ZIP, symlink public_html lama atau direktori media. Bila bukti berbeda, hentikan dan minta konfirmasi penyedia.
3. Lengkapi tabel sebelum melanjutkan. Catat juga .htaccess induk dan anak, .user.ini, handler, FPM, aturan proxy/cache, path di bawah root induk, shared storage, dependensi lintas aplikasi dan hasil uji deep link. Simpan bukti sensitif di catatan operator privat.

| Layanan | Root fisik HTTP / HTTPS dan alias | PHP, FPM, Inherit | Uji sebelum / sesudah |
|---|---|---|---|
| visitigamedia.com dan www | belum diverifikasi | belum diverifikasi | WP → web baru |
| LMS | belum diverifikasi | belum diverifikasi | login dan aset |
| UAI | belum diverifikasi | belum diverifikasi | deep link dan aset |
| Smartroom | belum diverifikasi | belum diverifikasi | deep link dan aset |
| staging | belum diverifikasi | belum diverifikasi | akses dan noindex |
| beta | belum diverifikasi | belum diverifikasi | akses dan kebijakan indeks semula |

4. Paket mempertahankan pengecualian jalur `smart-classroom` dan `uai`. Pastikan pemetaannya sesuai layanan sebenarnya. Jangan memindahkan root anak, mengarsipkan LMS, atau menambahkan bypass berdasarkan nama. Bila ada aplikasi lain di bawah root yang akan tertangkap dispatcher atau menerima aturan induk, minta isolasi vhost dari Qwords atau buat dan uji ulang paket sebelum cutover. Periksa ACME, file provider dan Search Console. Paket tidak mengaktifkan pengecualian HTML verifikasi Google tertentu. Jika wajib, siapkan build ulang dengan nama yang terverifikasi.
5. Periksa kembali A menuju 103.28.12.221, AAAA bila ada, SNI, rantai TLS dan masa berlaku, HTTP ke HTTPS, www ke apex, serta host lain. Jangan mengubah DNS atau SSL untuk swap ini. Minta Qwords memastikan proxy atau LiteSpeed menghormati ACL, rewrite END, InheritDownBefore, Authorization, mod_headers, CSP, aturan file statis, dan tidak menyajikan PHP sebagai teks.
6. Jeda perubahan CMS menjelang cutover. Cocokkan bukti terbaru dengan [database-check.json](database-check.json). Bila perlu, setelah otorisasi baca, gunakan hanya SELECT dari [03-verify.sql](../cms-final-20261218/03-verify.sql) pada backup terkini terisolasi. Harus APPLIED, final_ok=1, schema 1–3, FK aktif, seluruh 16 hash cocok, 64 News, 50 Portfolio, 115 media dan alias 6/12. Cocokkan 115 berkas dengan [manifest media](../cms-final-20261218/media/manifest.json). Hentikan bila ada drift. Jangan jalankan migration, seed, importer, delta atau rollback SQL.
7. Periksa kuota byte dan inode aktual, batas upload dan ekstraksi. ZIP 98.586.814 byte, hasil ekstraksi 107.521.803 byte termasuk manifest, sekitar 644 inode deployment ditambah manifest, direktori pembungkus dan arsip. Hitung terpisah seluruh backup, ruang sementara, rollback WordPress, media serta sesi. Siapkan pemindahan balik yang teruji pada filesystem yang sama.

## 2. Siapkan pasangan rilis secara privat

1. Sebelum transfer periksa [SHA-256 ZIP](qwords-production.zip.sha256) terhadap salinan lokal tepercaya. Dari root repository jalankan `npm.cmd run verify:qwords -- outputs/production-20261218/qwords-production.zip`. Hentikan jika gagal. Setelah izin deployment, unggah hanya ZIP ke folder persiapan privat **di luar semua document root**. Verifikasi SHA-256 di server lewat Terminal atau operator Qwords. Ekstrak ke folder baru kosong di sana, jangan ekstrak di atas WP.
2. Verifikasi kembali panjang dan SHA-256 setiap path relatif terhadap [manifest.json](manifest.json) eksternal. Cocokkan juga manifest internal dengan checksum eksternal. Pastikan kedua .htaccess ikut diekstrak. Simpan ZIP, manifest, laporan, snapshot dan cadangan di luar area publik. Jangan taruh folder keluaran ini secara utuh pada server web.
3. Tentukan R sebagai root fisik yang sudah dibuktikan dan P sebagai direktori induk fisiknya. Isi `public_html/` di dalam ZIP adalah calon isi R. Dispatcher `R/_qwords.php` memerlukan `P/qwords-private/runtime.php`. Pastikan P/qwords-private di luar setiap webroot, bisa dibaca oleh PHP dan tidak dipakai layanan lain. Jika struktur tidak cocok, berhenti. Jangan menyiasatinya dengan menaruh backend di R.
4. Pada salinan privat, salin `qwords-private/config.production.example.php` menjadi `qwords-private/config.php` dan pertahankan config.example.php yang dirujuk. Isi db.host, db.port, db.user lengkap dengan prefiks cPanel, db.password dan app_secret dari penyimpanan rahasia operator sebelum baris return. Gunakan rahasia stabil minimal 32 byte acak, pertahankan rahasia CMS existing jika ada. Gunakan akun aplikasi terbatas untuk `visitiga_webcms_prod`. Batasi akses hanya ke pemilik dan handler yang perlu, misalnya 0600 bila sesuai. Jangan gunakan 0777.
5. Pertahankan `site_url=https://visitigamedia.com`, `staging=false`, kunci DeepL dan export kosong, `translationEnabled=false` serta `https_verified=false` sampai bukti HTTPS aplikasi baru tersedia. Evaluasi HSTS terpisah sesudah rollback window. Konfirmasikan data_path di `/home/visitiga/domains/visitigamedia.com/visitiga-data`, media_path tepat di `/home/visitiga/domains/visitigamedia.com/visitiga-data/media`. Verifikasi lokasi asli documents dan sessions yang diusulkan di bawah data_path. Periksa realpath, open_basedir, izin baca/tulis runtime dan isolasi dari semua webroot. Jangan menimpa 115 file, dokumen atau sesi existing.
6. Biarkan migration_routes membaca satu `wordpress-redirects.json` privat dan legacy_redirects kosong. Aturan root-rules.conf sudah menyatu. Jangan menempelnya lagi atau menambahkan redirect lama WordPress/cPanel. Pertahankan .htaccess di root dan wp-content/uploads. Hanya ada 104 media legacy terpilih di subtree tersebut. Jangan menggabungkannya dengan uploads WordPress lama. Tools dan tiga berkas definisi schema bawaan harus tetap privat dan tidak dijalankan.

## 3. PHP 8.4 hanya untuk domain utama

1. Catat versi dan handler semula beserta status FPM seluruh baris tabel. Periksa [pewarisan PHP cPanel](https://docs.cpanel.net/ea4/php/php-inheritance/) serta aturan handler induk. Jika PHP diwariskan, root dibagi, atau aplikasi legacy berada pada vhost yang sama, minta Qwords membuktikan isolasi dispatcher dan pemulihan versi lama terlebih dahulu. Jangan mengubah default akun, versi layanan lain, atau memilih semua domain.
2. Pada jendela perubahan yang disetujui, setelah trafik publik ditahan dan WordPress terlindungi, buka [cPanel → Software → MultiPHP Manager](https://docs.cpanel.net/cpanel/software/multiphp-manager-for-cpanel/). Centang hanya `visitigamedia.com`, pilih PHP 8.4 lalu **Apply** bila isolasi sudah terbukti. Jika tidak tersedia, handler ditentukan CloudLinux lain, atau perubahan berdampak ke child, hentikan dan libatkan Qwords. Jangan mengubah FPM secara massal.
3. Paket memakai `dispatcher_php84=false`, sehingga tidak memaksa handler Apache tertentu. Bandingkan perubahan .htaccess yang dibuat panel dengan salinan awal dan paket. Pertahankan hanya konfigurasi provider yang terverifikasi dan diperlukan, jangan hilangkan ACL. Jika perlu perubahan pada aturan paket, uji dan verifikasi ulang sebelum membuka trafik.
4. Minta bukti PHP **8.4** pada permintaan hasil rewrite ke dispatcher lewat diagnostik privat Qwords. Jangan membuat phpinfo publik. Pastikan pdo_mysql, dom, libxml, mbstring, fileinfo, json, session, openssl, dukungan gambar GD, ukuran upload, Authorization dan display_errors=Off. Bandingkan kembali versi, handler dan akses kelima layanan lain. PHP CLI tidak membuktikan versi web.

## 4. Cutover manual

1. Aktifkan jendela pemeliharaan lewat mekanisme operator yang disetujui. Simpan inventaris path asal dan tujuan, hash, aturan provider serta hak akses. Pastikan salinan WP lengkap dan pasangan backend lama bila ada siap dipulihkan. Jangan ganti root yang dipakai bersama.
2. Utamakan pertukaran direktori yang telah dibuktikan oleh Qwords untuk root terisolasi. Jika root utama tetap, gunakan File Manager dengan operasi Move terkontrol per inventaris. Pindahkan hanya berkas WP terkait ke lokasi rollback privat, termasuk aturan lama dan wp-content asli. Jangan tinggalkan salinan .old, ZIP atau wp-config di webroot. Pertahankan root lain, ACME, symlink dan aturan anak.
3. Tempatkan backend privat yang benar, lalu isi publik dan ACL uploads. Aktifkan .htaccess root teruji terakhir sebelum trafik dibuka. Lakukan langkah PHP pada bagian 3 dalam jendela yang sama. Verifikasi kembali checksum dan dokumentasikan setiap perubahan resmi panel. Pastikan tidak ada file WP lama yang dapat dieksekusi di root baru.
4. Uji lewat akses terbatas terlebih dahulu. Bersihkan hanya cache aplikasi utama yang relevan. Setelah lulus, buka trafik dan ulangi smoke test. Catat status HTTP, Location, waktu dan operator. Pantau log PHP, 5xx, 404 baru, CSP, media dan kuota.

## 5. Checklist smoke test

- [ ] HTTPS apex dan www benar. `/` dan `/?page_id=363` menuju `/en/` sekali. `/en/`, `/id/`, navigasi, hero, filter, detail News dan Portfolio berfungsi di desktop dan mobile.
- [ ] GET dan HEAD `/about/` → 301 → `/en/about/` 200. Bandingkan [426 URL](simulation-redirects.json) dan [202 URL](simulation-legacy.json) dengan hasil lokal, termasuk enam 404. Periksa alias, media statis, MIME dan tanpa loop.
- [ ] `/wp-content/uploads/2026/02/IMG_9584-scaled.jpg` 200. Direktori uploads, file tidak terdaftar, .php, .htaccess, /_qwords.php, /qwords-private/config.php, /.env, manifest dan backup tidak terbaca. Cek CSP, nosniff, DENY dan tidak ada eksekusi di uploads.
- [ ] API publik `/api/content/news?limit=1` 200 JSON, halaman tanpa gambar rusak. Sitemap 154 URL sesuai snapshot, robots mengizinkan publik, canonical dan hreflang tepat. Fallback bahasa dan admin noindex.
- [ ] Login dan logout admin terotorisasi, cookie aman, CSRF, peran, bahasa manual dan akses privat. Uji penulisan, unggah dan formulir hanya pada replika yang disetujui. Bandingkan semua layanan lain dengan tabel semula.

## 6. Rollback cepat ke WordPress

Jika PHP terbuka sebagai source, data privat terungkap, ada 5xx kritis, login gagal, aplikasi lain rusak, atau routing utama salah, tahan trafik dan edit segera. Catat waktu serta perubahan data. Simpan bukti dan libatkan penanggung jawab keamanan bila ada paparan.

1. Alihkan kembali ke root WP semula bila mekanisme swap teruji tersedia. Untuk root tetap, pindahkan hanya file rilis baru sesuai manifest ke folder privat karantina. Simpan pasangan backend dan konfigurasi secara privat. Jangan menyentuh root anak atau data CMS.
2. Kembalikan file WP asli, wp-content, symlink, hak akses dan konfigurasi provider dari inventaris. Pulihkan PHP/FPM semula hanya untuk domain terkait dan aktifkan aturan .htaccess lama setelah WP siap. Pastikan handler panel tidak menimpa aturan pemulihan.
3. Periksa HTTPS, beranda, permalink, wp-admin, gambar dan semua aplikasi lain. Segarkan cache utama dan buka trafik jika hasilnya sesuai kondisi awal. Pertahankan kedua database, media dan seluruh backup. Rekonsiliasi transaksi baru secara terpisah. Jangan menjalankan SQL balik, mengubah DNS atau mengganti SSL.
