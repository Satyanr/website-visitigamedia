# Production readiness Visitiga Media

**Pembaruan migrasi konten.** Kandidat konten WordPress asli menggantikan snapshot dummy untuk review staging. Status, artefak, dan gate produksi terbaru ada di [laporan ETL WordPress](WORDPRESS_CONTENT_ETL.md). Hasil pemeriksaan infrastruktur di bawah tetap menjadi riwayat preflight.

**Keputusan per 14 Desember 2026. Tunda cutover.** Build lokal mode produksi dan performance budget lulus dengan kandidat allowlist `smart-classroom,uai`. ZIP produksi dan SHA-256 rilis ditahan sampai gate hosting dan keputusan migrasi ditutup. Paket staging yang sudah diverifikasi masih tersedia.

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

## Bukti regresi dari hardening terakhir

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

## Validasi lanjutan kandidat produksi

| Area | Hasil |
|---|---|
| Snapshot produksi | **Konfirmasi operator** bahwa pemeriksaan database dan media produksi aman. Secara terpisah, payload dua dump staging dan produksi lokal identik pada 956 baris setelah komentar header metadata ekspor dikeluarkan. Perbandingan ini berlaku pada dump yang tersedia. Akses database dan storage produksi yang aktif tetap berdasarkan konfirmasi operator. |
| Prerender dan SEO | 34 halaman publik menggunakan canonical produksi dan hreflang ID/EN. Sitemap berisi 142 entri, robots mengizinkan area publik, admin tetap noindex, dan snapshot serta HTML publik bebas referensi origin staging. |
| Budget | Lulus. JS awal 121,8 KiB dari 125 KiB, CSS 19,6 KiB dari 22 KiB, hero 43,4 KiB dari 60 KiB, dan transfer awal 215,1 KiB dari 220 KiB. |
| Apache dan redirect | 11 tes terarah lulus tanpa skip. Ini mencakup rute dan handler existing dalam fixture Smart Classroom/UAI, scope CSP, nested rewrite, aset, dan proteksi backup. Sebanyak 124 mapping lolos validator dan GET/HEAD lokal dengan tepat satu 301 diikuti 200. |
| Handler PHP | `QWORDS_DISPATCHER_PHP84=false` pada kandidat. Konfigurasi Apache lokal tidak membuktikan kompatibilitas CloudLinux mod_lsapi. |
| Legacy | Operator menetapkan hanya Smart Classroom dan UAI yang dipertahankan. Audit pemuatan awal tidak menemukan referensi ke aplikasi inactive atau direktori WordPress. Pemeriksaan sisi server dan jalur interaktif oleh operator masih diperlukan. |

Log aktual terdapat di `artifacts/build-production-preflight.log`, `artifacts/seo-production-preflight.log`, `artifacts/budget-production-preflight.log` dan `artifacts/production-apache-preflight.log`. Dependency dan runtime aplikasi tidak berubah dalam putaran ini. Hasil hardening sebelumnya dipakai kembali.

## Snapshot untuk build

Dump staging yang diunduh 14 Desember 2026 sebelumnya dimuat ke instance MariaDB lokal terisolasi. Tool `server/qwords/tools/content-export.php` menghasilkan `artifacts/qwords-staging-snapshot-candidate.json` dengan SHA-256 `cc55a3cdaf5698ba201c4bf8b78d5c99db355bf91294c9617d6bd0bd5ada264b`. ID dan timestamp homepage, lima artikel dan 49 portfolio cocok dengan API publik staging saat diperiksa. Konfigurasi enam slide juga cocok, dengan gambar terverifikasi pada Advertising dan latar desain pada lima slide lainnya. Semua 65 referensi aset lokal yang teridentifikasi ada di repository.

## Inventaris WordPress dan kapasitas

Inventaris memuat 630 URL unik termasuk delapan URL aplikasi legacy inactive. Semua 85 mapping sebelumnya dipertahankan dan 39 aturan 301 ditambahkan. Sebanyak 498 URL WordPress masih perlu keputusan per kelompok. Tujuh URL aplikasi inactive mengikuti pengarsipan privat dan satu alias memiliki pengganti About yang sudah terbukti. Root masih mengikuti pemilihan bahasa. Tinjau paket keputusan di [ringkasan URL](WORDPRESS_RELEASE_DECISIONS.md). [Sitemap sumber](https://visitigamedia.com/sitemap_index.xml)

Paket staging memakai 50.425.551 byte terkompresi, 53.179.499 byte setelah ekstraksi dan 500 inode deploy. Untuk ZIP, manifest, direktori ekstraksi dan dua salinan setara rilis, cadangkan kira-kira 157 MB dan 1.005 inode sebelum overhead dan rollback WordPress. Dengan headroom yang dilaporkan sebesar 9.447 inode, skenario tersebut menyisakan kira-kira 8.442 inode sebelum biaya backup, media dan sesi. Ukur WordPress dan folder existing secara langsung sebelum menyetujui penggandaan. Angka produksi final menunggu laporan rilis.

## Gate yang masih terbuka

1. **Handler Qwords.** Verifikasi dispatcher saja memakai PHP 8.4 setelah rewrite internal pada CloudLinux mod_lsapi. Catat versi PHP legacy sebelum dan sesudah serta mekanisme isolasi yang diterima.
2. **Aplikasi dan vhost legacy.** Uji dua aplikasi dengan rules child dan kontrol yang sebenarnya, termasuk API yang digunakan dalam interaksi dan pemutaran video. Periksa referensi tersembunyi sebelum mengarsipkan empat aplikasi inactive. Kedua subdomain menjawab NXDOMAIN dari mesin audit. Cocokkan baseline DNS, vhost atau akses internal dengan operator. Konfirmasi file Search Console dan ACME yang harus dipertahankan.
3. **Kebijakan URL lama.** Setujui keputusan per kelompok untuk artikel, media, kategori dan arsip, serta dua portfolio tanpa identitas pengganti yang tuntas. Uji ulang sampling produksi pada replika. Status 410 belum ditambahkan.
4. **Penutupan paket.** Ukur ulang kapasitas, buat ZIP produksi setelah gate di atas ditutup, lalu cocokkan SHA-256 dan jalankan UAT paket final. `artifacts/qwords-production-preflight/` hanya berisi berkas untuk validasi lokal.

[Panduan DirectAdmin dan checklist](QWORDS_PRODUCTION_RELEASE.md) · [Audit aplikasi legacy](QWORDS_LEGACY_AUDIT.md) · [Inventaris URL](wordpress-url-inventory.csv) · [Mapping tervalidasi](wordpress-redirects.json)
