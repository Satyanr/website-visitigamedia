# Rilis produksi Visitiga Media

Untuk snapshot berisi konten WordPress asli, gunakan [runbook ETL WordPress](WORDPRESS_CONTENT_ETL.md). Paket staging terbaru memerlukan patch SQL dan paket media privat yang terpisah. Produksi menunggu persetujuan hasil review di staging.

## Sumber konten dan media

1. Setelah migrasi disetujui di staging, gunakan `artifacts/qwords-wordpress-content-export.json` sebagai snapshot konten asli atau ekspor ulang dari CMS yang sudah dimigrasikan bila operator mengubah isinya. Konfirmasi operator sebelumnya dan perbandingan dump staging versus produksi berlaku untuk baseline sebelum ETL. Cocokkan hash kandidat serta status patch dan media terhadap laporan ETL.
2. Untuk ekspor ulang, jalankan contoh berikut dan masukkan export key secara lokal pada prompt tersembunyi. Untuk salinan produksi terotorisasi, jalankan `php server/qwords/tools/content-export.php PATH_CONFIG_PRIVAT` dan simpan subset JSON publik dengan nama baru. Config PHP untuk salinan lokal diletakkan di luar webroot dan Git.

```powershell
New-Item -ItemType Directory -Force artifacts | Out-Null
$secure = Read-Host 'Qwords export key' -AsSecureString
$token = [Net.NetworkCredential]::new('', $secure).Password
try {
    $result = Invoke-WebRequest -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 30 `
        -Uri 'https://staging.visitigamedia.com/api/content-export' `
        -Headers @{ 'X-Qwords-Export' = $token } -ErrorAction Stop
    if ($result.StatusCode -ne 200) { throw 'Export gagal' }
    $snapshot = $result.Content | ConvertFrom-Json
    if ($snapshot.version -ne 1 -or !$snapshot.tables) { throw 'Format snapshot tidak valid' }
    [IO.File]::WriteAllText((Join-Path $PWD 'artifacts/qwords-content-export.json'),
        $result.Content, [Text.UTF8Encoding]::new($false))
    Get-FileHash -Algorithm SHA256 artifacts/qwords-content-export.json
} finally {
    Remove-Variable token,secure,result,snapshot -ErrorAction SilentlyContinue
}
```

3. Bandingkan jumlah dan ID record terbit, timestamp revisi, enam slide homepage, dan sampel artikel/portfolio bilingual dengan CMS staging dan salinan produksi. Pastikan file yang direferensikan di `/media/` ada di storage privat produksi dengan metadata database yang cocok, termasuk gambar hero dan embed video same-origin. Build menolak referensi ke origin staging maupun dokumen privat. Catat media hilang dan selesaikan dengan operator sebelum build.
4. Simpan snapshot dan catatan provenance secara privat. Gunakan `.env.example` untuk pengaturan build dan `qwords-production.config.example.php` untuk PHP. Isi kredensial hanya di `qwords-private/config.php` pada hosting dan simpan `wordpress-redirects.json` di lokasi privat yang sama. Pertahankan administrator, data CMS, dan skema versi 1 serta 2 pada database dedicated yang sudah disiapkan. Setelah disetujui, [impor hanya 003 dan verifikasi](MYSQL_DATABASE_SETUP.md#upgrade-002-ke-003) sebelum mengaktifkan CMS.

## Build dan verifikasi lokal

Gunakan `.env.example` sebagai konfigurasi kandidat. Prerender dan budget boleh dijalankan secara lokal sebelum bukti hosting tersedia. Buat ZIP final setelah gate dalam checklist ditutup. Jalankan audit dan regresi yang terdampak bila kode, dependency, snapshot, atau aturan hosting berubah. Hasil hardening terakhir tercatat di laporan kesiapan.

```powershell
$env:VITE_SITE_URL = 'https://visitigamedia.com'
$env:QWORDS_STAGING = 'false'
$env:QWORDS_ALLOW_OFFLINE = 'false'
$env:QWORDS_LEGACY_APPS = 'smart-classroom,uai'
$env:QWORDS_CONTENT_EXPORT = 'artifacts/qwords-wordpress-content-export.json'
# Set dispatcher and verification variables according to the accepted Qwords evidence.
npm.cmd run build:qwords
$env:BUILD_OUTPUT_DIR = 'dist-qwords'
npm.cmd run budget
npm.cmd run package:qwords
npm.cmd run validate:qwords-redirects -- docs/wordpress-redirects.json artifacts/qwords
npm.cmd run verify:qwords -- artifacts/qwords-production.zip
Get-FileHash -Algorithm SHA256 artifacts/qwords-production.zip
```

Hentikan urutan jika salah satu perintah gagal. Uji aturan dan artefak produksi pada replika terotorisasi dengan akses privat, DNS lokal atau host override, dan database terisolasi. Pastikan halaman publik tidak memuat noindex staging pada HTTP maupun HTML. Cocokkan SHA-256 independen dengan `artifacts/qwords-production.zip.report.json` setelah build, setelah transfer dan sebelum ekstraksi.

Untuk regresi SPA dan Lighthouse lokal, jalankan perintah berikut di sesi terpisah. Fixture menyediakan artikel, portfolio dan respons API hidrasi sintetis di loopback.

```powershell
node tests/e2e/create-preview-fixture.mjs
$env:VITE_SITE_URL = 'https://preview.example.test'
$env:QWORDS_CONTENT_EXPORT = 'artifacts/spa-fixture-content.json'
$env:QWORDS_PREVIEW_FIXTURE = $env:QWORDS_CONTENT_EXPORT
$env:LHCI_ARTICLE_URL = 'http://127.0.0.1:4173/id/news/test-news/'
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run test:lighthouse
```

## Checklist sebelum cutover

- [ ] Referensi snapshot, hash, dan pemeriksaan operator tentang database/media dicatat. Keputusan per kelompok URL, mapping final dan hasil uji GET/HEAD disetujui.
- [ ] Qwords mengonfirmasi handler `application/x-httpd-php84` bekerja hanya untuk `/_qwords.php` setelah rewrite internal. Pada replika, gunakan probe privat sementara dan hilangkan setelah verifikasi. Pastikan PHP yang digunakan aplikasi legacy tetap sesuai, fungsi child rewrite dan Authorization bekerja, dan PHP tidak tersaji sebagai source. Aktifkan `QWORDS_DISPATCHER_PHP84=true` setelah bukti ini tersedia. Jika handler domain sudah memberikan PHP 8.4 kepada dispatcher secara terisolasi dan terbukti, dokumentasikan konfigurasi itu.
- [ ] Selesaikan [uji Smart Classroom dan UAI](QWORDS_LEGACY_AUDIT.md), termasuk dependensi silang, baseline subdomain dan rules child. Pastikan salinan replika tidak mengakses data produksi untuk tindakan tulis.
- [ ] Verifikasi backup lokal WordPress, dotfiles, symlink yang sah, aset, hak akses direktori, dan jalur rollback. Ukur inode aktual dari cPanel.
- [ ] Simpan HTML Search Console yang asli jika dipakai dan aturan ACME yang sah. Tetapkan filename persis serta jadwalkan jeda edit CMS dan jendela pemulihan.

## Inventaris pemindahan dan penyimpanan

| Tindakan | File atau folder |
|---|---|
| Pindahkan WordPress ke `rollback-wordpress/<rilis>/` di luar document root | `wp-admin/`, `wp-includes/`, `wp-content/` termasuk uploads, themes dan plugins, serta file root WordPress seperti `index.php`, `wp-config.php`, `wp-config-sample.php`, `wp-login.php`, `wp-load.php`, `wp-blog-header.php`, `wp-cron.php`, `wp-settings.php`, `wp-activate.php`, `wp-comments-post.php`, `wp-links-opml.php`, `wp-mail.php`, `wp-signup.php`, `wp-trackback.php`, `xmlrpc.php`, `readme.html` dan `license.txt` bila ada. Simpan `.htaccess` WordPress sebagai salinan rollback dan catat bila `robots.txt`, sitemap atau `index.html` lama berasal dari WordPress. |
| Arsipkan legacy inactive | `beta/`, `brochure/`, `info/`, dan `lms/` setelah pemeriksaan referensi silang. Gunakan `rollback-wordpress/<rilis>/legacy-inactive/` atau direktori privat setara. |
| Karantina backup lama | `backup/`, `backup_17112022/` dan arsip/dump lain yang masih ada di document root. `cgi-bin/` tetap di luar allowlist. Identifikasi server alias atau kepemilikannya sebelum mengubah lokasi. |
| Pertahankan | `smart-classroom/` dan `uai/` lengkap dengan aset, dotfiles dan aturan child, seluruh document root/subdomain dan alias yang sudah dikonfigurasi, `.well-known/acme-challenge/`, dan HTML Search Console yang asli jika digunakan. Pertahankan `qwords-private/config.php` dan storage existing pada sibling privat, serta seluruh database, DNS, SSL dan email. |

Gunakan lokasi sumber dan tujuan persis dari File Manager. Tinjau per file untuk `.user.ini`, aturan PHP server-managed, symlink, dan aset bersama yang masih dipakai. Catat owner, izin, dan lokasi asli sebelum memindahkan apa pun.

## Pengarsipan legacy inactive

1. Catat ukuran, inode, entry point, dan nested `.htaccess` empat folder. Verifikasi tidak ada aset atau file yang masih dibutuhkan Smart Classroom, UAI, atau vhost lain sebelum masing-masing dipindahkan.
2. Buat direktori arsip privat bertanggal pada filesystem yang sama. Di jendela cutover, gunakan **Move** di File Manager, simpan struktur folder dan dotfiles, serta catat pasangan jalur untuk rollback. Konfirmasi arsip dapat dibaca dari File Manager dan tak memiliki alias publik.
3. Verifikasi URL root legacy inactive memberi hasil sesuai keputusan migrasi. Pertahankan database aplikasi, akun dan pengaturan vhost. Simpan folder hasil Move sampai periode rollback berakhir.

## Deployment manual di cPanel

Document root produksi adalah `/home/visitiga/public_html/`. Simpan konfigurasi, storage dan arsip di luar root tersebut. [Lokasi staging dan produksi](../DEPLOY_QWORDS.md)

1. Unggah ZIP final ke `deployment-production/` di luar document root. Verifikasi ulang hash. Ekstrak ke direktori privat itu melalui File Manager. Periksa manifest dan isi `public_html/` serta `qwords-private/`. Tempatkan konfigurasi privat di sibling `qwords-private/`. Simpan data di sibling `visitiga-data/` dengan subdirektori `media/`, `documents/`, dan `sessions/` serta izin minimum yang diperbolehkan hosting.
2. Simpan salinan `.htaccess` lama, konfigurasi privat, aturan provider dan isi manifest lama. Siapkan daftar lokasi sumber-ke-tujuan dan pastikan ruang tersedia untuk rollback. Salin mapping JSON ke sibling privat dan validasi formatnya.
3. Pada jendela cutover, pindahkan WordPress dan folder inactive sesuai inventaris. Tempatkan public assets dan bundle PHP privat yang baru, pertahankan `config.php`, media, sesi, serta rules child. Pastikan `_qwords.php` dapat memuat sibling privat. Promosikan `.htaccess` terakhir dengan konfigurasi handler yang telah disetujui dan Authorization forwarding. Pemeriksaan phpMyAdmin bersifat read-only.
4. Jalankan UAT dan catat perubahan selama cutover. Jika ada kegagalan kritis, gunakan rollback di bawah.

## Checklist UAT

- [ ] HTTPS, homepage ID/EN, navigasi dan hero enam slide, pagination, autoplay, mobile, dan gambar.
- [ ] GET/HEAD untuk URL migrasi, satu 301 ke canonical yang merespons 200. Status 404/410 untuk keputusan yang terdokumentasi, canonical dan hreflang reciprocal ID/EN, sitemap dan robots publik, admin noindex.
- [ ] Login, logout, session cookie, CSRF, status akses admin/anonim, dan role dengan akun uji. Uji penulisan CMS hanya pada replika yang terotorisasi.
- [ ] Summernote upload/kompresi, simpan dan muat ulang bilingual, gambar HTTPS, YouTube, Vimeo, MP4/WebM same-origin; sanitasi HTML, CSP browser dan akses media privat.
- [ ] Deep link, PHP/version, role, aset, CSP dan status aplikasi legacy yang disetujui. File verifikasi yang sah dan challenge ACME dapat dilayani.
- [ ] Dispatcher langsung, executable sisa WordPress, konfigurasi privat dan backup tetap terlindungi. Pantau 5xx, 404, error PHP, dan kuota.

## Checklist rollback

- [ ] Pemicu rollback mencakup 5xx meluas, PHP source, kegagalan login/akses privat, legacy yang rusak atau SEO/redirect kritis.
- [ ] Hentikan promosi dan edit CMS. Catat waktu, kasus gagal, dan perubahan data selama cutover. Simpan pasangan public/private rilis Qwords di direktori privat bila kuota mencukupi.
- [ ] Di File Manager aktifkan **Show Hidden Files**. Pindahkan file rilis baru sesuai manifest ke lokasi privat rollback; jaga folder legacy aktif dan file verifikasi. Pindahkan kembali file WordPress dan folder legacy inactive ke path asli dari catatan Move jika diperlukan untuk memulihkan keadaan sebelum cutover. Tempatkan `.htaccess` lama kembali setelah file aplikasi siap. Pertahankan semua database dan data CMS baru. Perubahan data yang perlu direkonsiliasi ditangani di luar rollback file.
- [ ] Purge cache yang relevan, uji halaman WP, permalink, login, legacy dan HTTPS. Pertahankan backup sampai jendela pemulihan berakhir. [Runbook rollback](QWORDS_ROLLBACK.md)

## Kapasitas

Angka terakhir yang diberikan adalah 20,22 GB dari 50 GB dan 240.553 dari 250.000 inode. Headroom awal sekitar 29,78 GB dan 9.447 inode, sebelum perubahan penggunaan hosting. Tambahkan ZIP, manifest, ekstraksi public/private, salinan publik/private yang sempat hidup bersamaan, backup/rollback, pertumbuhan media dan sesi. Angka ZIP fixture hanya baseline. Gunakan laporan JSON dari ZIP final untuk ukuran dan inode sesungguhnya. Pemindahan dalam filesystem yang sama menghindari salinan kedua, setelah mekanisme File Manager diverifikasi. Ukur rollback WordPress secara tersendiri karena ukuran dan jumlah filenya dapat berbeda jauh dari rilis baru.
