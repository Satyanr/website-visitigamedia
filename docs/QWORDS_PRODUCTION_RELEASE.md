# Rilis produksi Visitiga Media

## Sumber konten dan media

1. Gunakan endpoint HTTPS `/api/content-export` dengan header privat `X-Qwords-Export` dari staging yang terotorisasi. Minta operator memastikan database produksi mencerminkan revisi staging yang sama, atau gunakan salinan database produksi yang tepercaya. Catat origin, waktu ekspor, revisi terakhir dari CMS, hash SHA-256, dan selisih staging versus produksi.
2. Jalankan contoh berikut di folder repositori. Masukkan export key secara lokal pada prompt tersembunyi. Untuk ekspor dari salinan database produksi lokal, jalankan `php server/qwords/tools/content-export.php PATH_CONFIG_PRIVAT` dan simpan hasil JSON di path yang sama. Config PHP untuk salinan lokal diletakkan di luar webroot dan Git.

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
4. Simpan snapshot dan catatan provenance secara privat. Gunakan `.env.example` untuk pengaturan build dan `qwords-production.config.example.php` untuk PHP. Isi kredensial hanya di `qwords-private/config.php` pada hosting dan simpan `wordpress-redirects.json` di lokasi privat yang sama. Pertahankan administrator, data CMS, dan skema versi 1 serta 2 pada database dedicated yang sudah disiapkan.

## Build dan verifikasi lokal

```powershell
npm.cmd ci
npm.cmd audit --omit=dev
npm.cmd audit
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npx.cmd playwright install chromium
& ([scriptblock]::Create((Get-Content -Raw scripts/test-qwords-mariadb.ps1)))
npm.cmd run build:qwords
$env:BUILD_OUTPUT_DIR = 'dist-qwords'
npm.cmd run budget
npm.cmd run package:qwords
npm.cmd run validate:qwords-redirects -- docs/wordpress-redirects.json artifacts/qwords
npm.cmd run verify:qwords -- artifacts/qwords-production.zip
Get-FileHash -Algorithm SHA256 artifacts/qwords-production.zip
```

Hentikan urutan jika salah satu perintah gagal. Gunakan hanya snapshot yang telah direkonsiliasi. Jalankan browser suite fixture Qwords secara terpisah sebelum build produksi, dengan origin `https://qwords-stage.example.test`, staging aktif, dan output sementara. Uji artefak produksi yang sama pada replika terotorisasi dengan akses privat, DNS lokal atau host override, dan database terisolasi. Pastikan halaman publik tidak memuat noindex staging pada HTTP maupun HTML. Cocokkan SHA-256 independen dengan `artifacts/qwords-production.zip.report.json` setelah build, setelah transfer dan sebelum ekstraksi.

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

- [ ] Snapshot, media, daftar aplikasi, mapping URL, dan semua hasil regresi disetujui. Semua target dinamis dan media legacy yang dipertahankan lulus GET dan HEAD.
- [ ] Qwords mengonfirmasi handler `application/x-httpd-php84` bekerja hanya untuk `/_qwords.php` setelah rewrite internal. Pada replika, gunakan probe privat sementara dan hilangkan setelah verifikasi. Pastikan PHP yang digunakan aplikasi legacy tetap sesuai, fungsi child rewrite dan Authorization bekerja, dan PHP tidak tersaji sebagai source. Aktifkan `QWORDS_DISPATCHER_PHP84=true` setelah bukti ini tersedia. Jika handler domain sudah memberikan PHP 8.4 kepada dispatcher secara terisolasi dan terbukti, dokumentasikan konfigurasi itu.
- [ ] Cocokkan database dan user khusus produksi, schema version 1 dan 2, admin, media, izin direktori, kapasitas dan kuota.
- [ ] Verifikasi backup lokal WordPress, dump SQL, dotfiles, symlink yang sah, aset, dan jalur rollback. Ukur inode aktual dari DirectAdmin.
- [ ] Simpan HTML Search Console yang asli dan aturan ACME yang sah. Tentukan file atau folder legacy yang harus dipertahankan, termasuk aturan child. Jadwalkan jeda edit CMS dan jendela pemulihan.

## Deployment manual di DirectAdmin

1. Unggah ZIP final ke `deployment-production/` di luar document root. Verifikasi ulang hash. Ekstrak ke direktori privat itu melalui File Manager. Periksa manifest dan isi `public_html/` serta `qwords-private/`. Tempatkan konfigurasi privat di sibling `qwords-private/`. Simpan data di sibling `visitiga-data/` dengan subdirektori `media/`, `documents/`, dan `sessions/` serta izin minimum yang diperbolehkan hosting.
2. Salin atau pindahkan bagian WordPress yang diganti ke `rollback-wordpress/` secara terencana, termasuk `.htaccess` lama dan dotfiles yang relevan. Pertahankan folder legacy yang diotorisasi dan file verifikasi/ACME. Jangan menggandakan pohon produksi sampai kuota inode diperiksa. Jalur fallback di File Manager dan waktu freeze harus disepakati sebelum pemindahan.
3. Pindahkan file publik dan PHP private dari staging ekstraksi ke lokasi final. Verifikasi `_qwords.php` dan sibling private lengkap. Promosikan `.htaccess` terakhir dalam jendela cutover. Pertahankan Authorization forwarding. Pada phpMyAdmin gunakan pemeriksaan read-only untuk schema/database produksi existing. Rilis ini memakai database yang sudah disiapkan.
4. Jalankan UAT. Jika kegagalan kritis muncul selama jendela pemulihan, jalankan rollback. Catat perubahan yang terjadi setelah cutover agar data baru dapat direkonsiliasi.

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
- [ ] Kembalikan file WordPress dan `.htaccess` asli pada document root bersama file verifikasi dan aturan legacy sebelumnya. Pulihkan database WordPress hanya bila pemeriksaan menunjukkan perlu dan backup terbukti cocok. Lindungi data CMS baru untuk rekonsiliasi terpisah.
- [ ] Purge cache yang relevan, uji halaman WP, permalink, login, legacy dan HTTPS. Pertahankan backup sampai jendela pemulihan berakhir. [Runbook rollback](QWORDS_ROLLBACK.md)

## Kapasitas

Angka terakhir yang diberikan adalah 20,22 GB dari 50 GB dan 240.553 dari 250.000 inode. Headroom awal sekitar 29,78 GB dan 9.447 inode, sebelum perubahan penggunaan hosting. Tambahkan ZIP, manifest, ekstraksi public/private, salinan publik/private yang sempat hidup bersamaan, backup/rollback, pertumbuhan media dan sesi. Angka ZIP fixture hanya baseline. Gunakan laporan JSON dari ZIP final untuk ukuran dan inode sesungguhnya. Pemindahan dalam filesystem yang sama menghindari salinan kedua, setelah mekanisme File Manager diverifikasi. Ukur rollback WordPress secara tersendiri karena ukuran dan jumlah filenya dapat berbeda jauh dari rilis baru.
