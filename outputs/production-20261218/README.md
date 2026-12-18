# Rilis production visitigamedia.com · 18 Desember 2026

**GO untuk paket final lokal. NO-GO untuk cutover.** Belum ada persetujuan deployment manual, bukti root fisik cPanel, konfirmasi akhir migrasi Qwords dan isolasi handler PHP 8.4. WordPress masih live. Tidak ada tindakan hosting.

## Paket

- [qwords-production.zip](qwords-production.zip) · 98.586.814 byte · SHA-256 `ad389094480e6adfd047240a596dc47086bafd6788c20abe9a69873af0eb6e0e`
- [Checksum ZIP](qwords-production.zip.sha256) · [Manifest 561 file](manifest.json) · [Ukuran dan inode](qwords-production.zip.report.json) · [Checksum berkas pendamping](SHA256SUMS.txt)
- [Snapshot publik](snapshot.json) · [Pemeriksaan database](database-check.json) · [Hasil validasi](validation.json) · [Runbook, PHP 8.4, smoke test dan rollback](RUNBOOK-CPANEL.md)

Gunakan hanya ZIP di direktori ini untuk rilis yang telah diuji. Jangan menaruh arsip atau dokumen pendamping di webroot. ZIP memuat 561 file deployment ditambah manifest. Bagian privat memuat template `config.production.example.php` tanpa rahasia, tools CLI dan definisi schema 001–003 bawaan packager. Tidak ada config.php aktif, dump, delta, seed, akun, sesi atau inquiry. Tidak ada SQL yang perlu dijalankan.

## Bukti sumber

Backup lokal terbaru `visitiga_webcms_prod (3).sql` tanggal 18 Desember pukul 22.35 WIB, 485.887 byte. SHA-256 `f8dbf064a9b01619b3cc935383dce0377662f19d57bde389428c6c5350731579`. Pemulihan dibatasi ke struktur 24 tabel, baris 16 koleksi CMS dan schema_versions pada MariaDB 10.11.19 terisolasi. Tujuh tabel lain hanya dipulihkan strukturnya. Tidak ada replay migration atau delta.

SELECT dari 03-verify.sql lulus sebelum dan sesudah uji. Schema 1, 2, 3, foreign key aktif, APPLIED, final_ok=1. Fingerprint 16 koleksi cocok dengan cms-final-20261218, `14214402db0e0eb2b08ab4a814aa24828e6e366f37faa0a573c5f7bbd486eadf`. Hasilnya 64 News, 50 Portfolio, 115 media, 6 alias News, 12 alias Portfolio dan 10 relasi layanan. Exporter resmi `server/qwords/tools/content-export.php` menghasilkan 11 koleksi publik identik dengan snapshot rekonsiliasi. SHA-256 snapshot baru `1ddb41069444d54050aa251acea37710a0105381556d7a4b984c7fa34eae55fc`.

## Cara paket dirakit

Sumber Git main `7c6780dfa509d56a65bbf4ee6f044d591537a337` bersih sebelum pekerjaan. Build resmi di salinan terisolasi menggunakan snapshot baru, origin `https://visitigamedia.com`, MySQL, staging=false dan offline=false. Konfigurasi privat menonaktifkan terjemahan otomatis lewat kunci DeepL kosong. Handler khusus PHP dan pengecualian HTML verifikasi Google tidak dipaksakan.

Packager standar menghasilkan 454 file. Pada salinan paket itu, 104 berkas legacy tervalidasi, ACL uploads, satu JSON redirect dan satu template konfigurasi ditambahkan. Aturan root-rules.conf disisipkan satu kali setelah proteksi awal dan sebelum dispatcher. Penghapusan blok itu dalam pemeriksaan memulihkan teks .htaccess bawaan secara identik. Hanya redirect-approved.json dari paket 18 Desember dipakai sebagai wordpress-redirects.json. Tidak ada hash atau path penyimpanan dari 115 media CMS dalam ZIP. Manifest dihitung ulang lewat artifactManifest, arsip dibuat dengan scripts/qwords-zip.php dan diverifikasi lagi memakai verify:qwords. Build standar tanpa langkah penggabungan tersebut tidak menghasilkan paket yang sama.

## Hasil akhir pengujian lokal

Baris memakai satuan berbeda dan beberapa memeriksa objek yang sama. Jangan menjumlahkan semua baris sebagai jumlah skenario unik.

| Pemeriksaan | Lulus | Gagal | Dilewati |
|---|---:|---:|---:|
| ESLint dan typecheck | 2 | 0 | 0 |
| Vitest, 26 file | 91 | 0 | 0 |
| npm run test:qwords | 69 | 0 | 1 |
| build:qwords, package:qwords, verify:qwords final | 3 | 0 | 0 |
| Fingerprint koleksi CMS | 16 | 0 | 0 |
| Hash file deployment setelah ekstraksi | 561 | 0 | 0 |
| Performance budget | 4 | 0 | 0 |
| Prerender statis | 34 | 0 | 0 |
| API publik dibandingkan dengan snapshot dan endpoint komentar kosong | 12 | 0 | 0 |
| robots.txt dan URL sitemap | 155 | 0 | 0 |
| Canonical dan hreflang ID, EN, x-default | 262 | 0 | 0 |
| Fallback noindex di antara 262 URL | 108 | 0 | 0 |
| Alias slug dalam dua bahasa | 36 | 0 | 0 |
| Mapping utama, GET dan HEAD per URL | 426 | 0 | 0 |
| URL tambahan, GET dan HEAD per URL | 202 | 0 | 0 |
| Media, GET dan HEAD per URL | 266 | 0 | 0 |
| Akses privat, GET dan HEAD | 44 | 0 | 0 |
| Aserasi header keamanan | 48 | 0 | 0 |
| Proteksi legacy, 21 path GET dan HEAD serta satu POST | 43 | 0 | 0 |
| Chromium desktop 1440 × 900 | 182 | 0 | 0 |
| Chromium mobile 390 × 900 | 182 | 0 | 0 |

Satu tes bawaan real MariaDB/MySQL HTTP integration dilewati karena fixture yang menerapkan migration tidak diaktifkan. Pengujian terpisah memakai Apache lokal, PHP 8.4.28 FastCGI, MariaDB dan ekstraksi ZIP. Pada percobaan awal, path FastCGI dan storage fixture perlu dikoreksi. Endpoint komentar sempat 503 karena struktur tabel tambahan belum tersedia. Setelah pemulihan struktur kosong dan penyesuaian waktu tunggu render, pengujian penuh berhasil tanpa mengubah file rilis. Tidak dilakukan login dengan akun nyata, penulisan produksi, pengujian TLS hosting atau layanan eksternal.

- [Mapping utama](simulation-redirects.json) memuat 424 respons 301 langsung ke 200 dan dua 200 langsung. [URL tambahan](simulation-legacy.json) memuat 122 respons 301 langsung ke 200, 74 respons 200 langsung dan enam 404 disengaja. Tidak ada rantai atau loop. Enam pengecualian adalah `/tag/c/`, `/?p=184`, `/?page_id=54920`, `/author/administrator/`, `/dt_gallery/our-gallery/` dan `/test/`.
- [Chromium](browser-checks.json) memakai GET lokal melalui intersepsi origin. Tiap lebar mencakup 154 halaman dan 28 filter dengan hasil koleksi yang dibandingkan dengan slug yang diharapkan. Tidak ditemukan gambar rusak pada sampel render. Uji lebar mobile memakai viewport browser desktop.
- Metadata ukuran, SHA-256 dan MIME dari 115 baris CMS cocok. Pengujian HTTP fisik meliputi 108 media CMS lokal, 104 media legacy dan 54 berkas statis yang dipertahankan. Tujuh media CMS sebelumnya tidak diuji ulang secara fisik di sini. Bukti kesamaan 115 file hosting berasal dari konfirmasi pengguna.
- Batas ukuran dalam KiB terpenuhi. JavaScript gzip 123,2/125, CSS gzip 19,8/22, hero 43,4/60 dan transfer awal 216,6/220. Ini pengukuran build lokal, tanpa pengukuran latensi hosting.

## Daftar perubahan dan batas rilis

Seluruh tambahan untuk diserahkan berada di `outputs/production-20261218/`. Daftar rinci ada di [SHA256SUMS.txt](SHA256SUMS.txt) yang mengecualikan dirinya sendiri. Tidak ada perubahan file terlacak pada aplikasi atau paket rekonsiliasi sebelumnya. Direktori kerja pengujian lokal yang diabaikan Git di `.qwords-test/release18/` berisi fixture privat dan tidak boleh didistribusikan. Server uji dihentikan. Tidak ada upload, deployment, commit, push atau perubahan database hosting, DNS, SSL, WordPress, PHP hosting maupun public_html.
