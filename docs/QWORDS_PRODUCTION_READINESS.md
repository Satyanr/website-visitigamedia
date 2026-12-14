# Production readiness Visitiga Media

**Keputusan per 14 Desember 2026. Tunda cutover.** Hardening dan regresi lokal lulus. Snapshot kandidat staging tersedia. Rilis masih memerlukan rekonsiliasi snapshot dengan database produksi dan bukti dari hosting. Gate build produksi telah diuji menolak kondisi tanpa sumber snapshot. `artifacts/qwords-production.zip` dan SHA-256 produksi belum tersedia.

## Dependensi dan cakupan runtime

| Pemeriksaan | Baseline | Setelah pembaruan |
|---|---|---|
| `npm audit --omit=dev` | 1 high, 1 moderate | 0 |
| `npm audit` | 4 low, 13 moderate, 29 high, 4 critical | 0 |

`react-router-dom` dan `react-router` terkunci pada 7.18.7. Aplikasi memakai `BrowserRouter` di browser. SEO build menjalankan Chromium lokal dan menulis HTML, sedangkan request HTTP rilis diproses Apache dan PHP.

| Advisory | Penilaian berdasarkan mode React Router |
|---|---|
| Route matching DoS | Declarative Mode termasuk cakupan. Versi sebelumnya berpotensi membebani CPU browser saat routing. Request server diproses PHP. [GHSA-x8j4-g9rr-8j87](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) |
| Route discovery DoS | Memerlukan runtime SSR dengan lazy discovery atau mode RSC. Prerender Chromium berjalan saat build; permintaan publik tidak masuk runtime tersebut. [GHSA-2rq8-3rm6-2w8f](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f) |
| Deserialisasi | Memerlukan deserializer Framework Mode. SPA mengambil data dari API PHP. [GHSA-qhgm-jj2j-75wj](https://github.com/advisories/GHSA-qhgm-jj2j-75wj) |
| XSS redirect RSC | Memerlukan markup redirect yang dirender runtime RSC. SPA memakai routing deklaratif dan redirect HTTP ditangani PHP. [GHSA-mjj8-rxh9-q8f5](https://github.com/advisories/GHSA-mjj8-rxh9-q8f5) |
| Open redirect | Advisory mencakup Data, Framework, dan RSC dengan tujuan redirect yang tidak tepercaya. Aplikasi memakai `Routes` deklaratif. PHP memvalidasi mapping migrasi pada validator sendiri. [GHSA-7m2v-44vx-v55w](https://github.com/advisories/GHSA-7m2v-44vx-v55w) |
| CSRF tindakan server | Advisory berlaku pada actions di Framework/RSC. Aksi CMS memakai perlindungan origin dan CSRF di PHP. [GHSA-8wpx-2pj4-ggvx](https://github.com/advisories/GHSA-8wpx-2pj4-ggvx) |

| Tooling | Perubahan pada lockfile |
|---|---|
| ESLint dan Express melalui Lighthouse CI | `eslint → cross-spawn` 7.1.2. `@lhci/cli → express → proxy-addr` 2.0.8. |
| Vitest | 5.1.2 dengan `@vitest/mocker` 5.1.2, tanpa `tinypool`. Vitest dan Vite dipilih dengan peer dependency kompatibel. |
| Vite dan pengolahan aset | Vite 7.3.8, esbuild 0.28.2, Rollup 4.71.0, PostCSS 8.5.35, Sharp 0.35.6 dan nanoid 3.3.20. |
| Lighthouse CI | 0.17.0 dinaikkan terpisah. Tree baru memperbarui `basic-ftp`, `ws` dan `zod` serta menghapus `extract-zip` dan `glob`. Resolusi transitif juga memperbarui `minimatch`, `brace-expansion` dan `js-yaml` dalam rentang yang didukung parent. |

Audit dilakukan terhadap registry npm dengan lockfile baseline dan hasil `npm ci`. `npm explain` dan `npm ls --all` disimpan di `artifacts/`. Tooling dev berjalan lokal saat build atau pengujian. Paket Qwords berisi bundel browser, aset, dispatcher dan kode PHP privat. Audit npm meliputi paket npm yang terdaftar, dengan konfigurasi hosting diperiksa sebagai bagian dari preflight.

## Bukti regresi

| Pemeriksaan | Hasil |
|---|---|
| Clean install, ESLint dan TypeScript | Lulus. npm memberi peringatan deprecation dan deklarasi instalasi esbuild. Bundler berhasil dijalankan. |
| Vitest | 88/88 pada Node 22.24, 24.24, dan 26.15 tanpa `NODE_OPTIONS=--no-webstorage`. |
| Qwords, PHP, Apache dan MariaDB | 65 lulus, 0 gagal, 0 skipped. PHP CLI 8.4.28 dan MariaDB 10.11.19. Skema fixture baru dipasang dan diuji melalui HTTP dengan kredensial acak khusus loopback. Apache menguji nested rewrite, cakupan handler, CSP, ACME dan Google verification. |
| Qwords browser | 6/6 pada paket staging yang diuji di loopback, termasuk enam slide hero dari fixture browser, rotasi/pagination, Summernote upload dan embed lintas bahasa, hydration, noindex staging, serta navigasi publik/admin. |
| SPA, Lighthouse dan SEO | SPA 5/5. Lighthouse memenuhi ambang accessibility, best practices dan SEO pada lima URL lokal. Warna teks statistik tetap kontras selama animasi. Prerender tervalidasi untuk 38 halaman SPA fixture dan 34 halaman Qwords staging. |
| Performance budget Qwords | Lulus. JS awal 121,8 KiB dari batas 125 KiB. Transfer awal 215,1 KiB dari 220 KiB. |
| Redirect | 85 mapping lolos validator `migration_routes` dan uji GET/HEAD melalui Apache lokal dengan satu 301 ke 200. |
| ZIP staging | Struktur dan SHA-256 semua anggota lulus. SHA-256 arsip dihitung ulang secara independen dan cocok dengan laporan JSON. |

Paket staging hasil snapshot kandidat tersimpan di `artifacts/qwords-staging.zip`. SHA-256 `f6f2f97484b4d94eafb81ebc95277a5b33015e9f0f2a279f76ac21d551146997`. Statistik dan file terbesar tersedia di `artifacts/qwords-staging.zip.report.json`.

## Snapshot staging

Dump staging yang diunduh 14 Desember 2026 dimuat ke instance MariaDB lokal terisolasi. Tool `server/qwords/tools/content-export.php` menghasilkan `artifacts/qwords-staging-snapshot-candidate.json` dengan SHA-256 `cc55a3cdaf5698ba201c4bf8b78d5c99db355bf91294c9617d6bd0bd5ada264b`. ID dan timestamp homepage, lima artikel dan 49 portfolio cocok dengan API publik staging saat diperiksa. Konfigurasi enam slide juga cocok, dengan gambar terverifikasi pada Advertising dan latar desain pada lima slide lainnya. Semua 65 referensi aset lokal yang teridentifikasi ada di repository. Snapshot tidak berisi rujukan origin staging. Kesetaraan salinan ini dengan CMS dan storage produksi masih memerlukan konfirmasi operator.

## Inventaris WordPress dan kapasitas

Inventaris memuat 622 URL unik dari sembilan sub-sitemap dan dump WordPress lokal, termasuk 64 artikel, 50 item portfolio, 12 kategori artikel, 168 URL media dan 287 permalink query. Sebanyak 85 URL memiliki mapping 301, root mengikuti pemilihan bahasa yang sudah ada, dan 536 menunggu peninjauan. Mapping mencakup 13 halaman, indeks dan query lama, ditambah 36 proyek dan 36 query permalink proyek. Untuk setiap proyek, slug dan judul yang dinormalisasi cocok pada ekspor WordPress dan CMS, WordPress dan staging mengembalikan 200 pada halaman detail, canonical staging cocok, dan query lama menuju permalink WordPress yang tepat. Cocokkan sisa artikel, kategori, lampiran, dan arsip dengan snapshot serta media produksi sebelum menentukan 301, 404 atau 410. [Sitemap sumber](https://visitigamedia.com/sitemap_index.xml)

Paket staging memakai 50.425.551 byte terkompresi, 53.179.499 byte setelah ekstraksi dan 500 inode deploy. Untuk ZIP, manifest, direktori ekstraksi dan dua salinan setara rilis, cadangkan kira-kira 157 MB dan 1.005 inode sebelum overhead dan rollback WordPress. Dengan headroom yang dilaporkan sebesar 9.447 inode, skenario tersebut menyisakan kira-kira 8.442 inode sebelum biaya backup, media dan sesi. Ukur WordPress dan folder existing secara langsung sebelum menyetujui penggandaan. Angka produksi final menunggu laporan rilis.

## Pemeriksaan yang membutuhkan operator

1. Konfirmasi kandidat snapshot staging terhadap database produksi dan file media terbaru, atau sediakan subset publik dari salinan produksi menggunakan prosedur runbook.
2. Verifikasi masing-masing aplikasi legacy pada replika Qwords, termasuk `beta` dengan body kosong pada GET, `brochure` 403, dan deep link course LMS yang 404. Konfirmasi filename Search Console yang asli dan server ACME.
3. Buktikan isolasi dispatcher PHP 8.4 dengan CloudLinux mod_lsapi serta child `.htaccess` yang sebenarnya. Uji Apache lokal menggunakan handler marker untuk memverifikasi scope konfigurasi. Hasil tersebut belum mencakup mod_lsapi.
4. Cocokkan URL WordPress yang tersisa dan periksa target dinamis serta media. Validasi kembali mapping pada artefak final. Catat keputusan 404/410 yang memiliki bukti.
5. Buat, verifikasi dan catat hash ZIP produksi setelah semua gate lulus. UAT produksi harus membuktikan status indexability, endpoint privat, legacy dan kapasitas pada host yang representatif.

[Panduan DirectAdmin dan checklist](QWORDS_PRODUCTION_RELEASE.md) · [Audit aplikasi legacy](QWORDS_LEGACY_AUDIT.md) · [Inventaris URL](wordpress-url-inventory.csv) · [Mapping tervalidasi](wordpress-redirects.json)
