# Audit rilis Visitiga Media · 17 Desember 2026

**NO-GO untuk upload dan cutover.** Build production lokal lulus secara teknis. Ekspor belum dikonfirmasi terbaru atau disetujui. Konten produksi dan snapshot berbeda, PHP dispatcher belum terbukti sesuai, dan tiga sertifikat HTTPS gagal validasi. Gunakan [runbook DirectAdmin](DIRECTADMIN_CUTOVER_20261217.md) setelah hambatan ditutup.

## Repository dan batas audit

Branch main bersih pada awal audit, HEAD dan ref lokal origin/main sama di fbe6359a8b8ff95ec997f63ef73eddddad4c3537. Tidak ada fetch. Commit tersebut sudah memuat 11 file perbaikan 003. SHA-256 SQL 46223e38ce9b426555a7bf546e6d6cc1930df92cc5bea3b75a45406536f2e93e. Status schema production 1–3, 5 News dan 0 alias berasal dari operator. Tidak ada query ke database hosting, perubahan data eksternal, terjemahan, seed, deployment, commit atau push.

Dua file dokumentasi baru adalah laporan ini dan runbook. Kode aplikasi, SQL dan dependency tidak diubah. Bukti lokal di [direktori audit](../artifacts/release-audit-20261217/) diabaikan Git. Salinan kerja uji disimpan di .qwords-test/release-audit-20261217/ setelah pengujian agar Vitest utama tidak menghitung tes duplikat. ZIP staging lama tetap utuh.

## Paket kandidat yang dikarantina

| Ukuran dan identitas | Hasil |
|---|---|
| Lokasi relatif | artifacts/release-audit-20261217/qwords-production-CANDIDATE-NO-GO.zip |
| ZIP / hasil ekstraksi | 50.812.830 / 54.784.763 byte |
| SHA-256 | 08e3c385e072fac06b20ac953cacb7084398b4c760f65fa86d73c886dd465ac0 |
| Manifest | 433 file publik, 21 privat, 51 direktori, 505 inode deploy. Dengan manifest ada 455 file di ZIP. |
| Mode | https://visitigamedia.com · mysql · staging=false · offline=false · dispatcher_php84=false |
| Legacy | smart-classroom,uai sesuai konfigurasi sebelumnya. LMS dan vhost aktual masih harus dikonfirmasi. Tidak ada nama file verifikasi Google yang diaktifkan. |

[Manifest per file](../artifacts/release-audit-20261217/manifest.json) · [Report paket](../artifacts/release-audit-20261217/qwords-production-CANDIDATE-NO-GO.zip.report.json) · [Checksum](../artifacts/release-audit-20261217/SHA256SUMS.txt)

Paket dibuat dengan build:qwords dan package:qwords dalam salinan terpisah dari file terlacak. ZIP diberi label NO-GO dan diverifikasi lagi. Tidak ditemukan .env, config.php berisi kredensial, dump, seed, fixture, .git, node_modules, source map atau log. Hanya config.example.php privat dengan nilai kosong, tiga migration schema dan CLI privat. Tidak ada eksekusi SQL otomatis. File mapping, kredensial, database serta media CMS tidak disertakan oleh packager. File [mapping privat terpisah](../artifacts/release-audit-20261217/wordpress-redirects.json) harus dimuat oleh konfigurasi server setelah disetujui.

## Konten dan SEO

Ekspor artifacts/qwords-content-export.json berukuran 377.036 byte, waktu modifikasi lokal 16 Desember pukul 20.12 WIB, SHA-256 03d13b749b6157bb1f2c18300355c741b2e7eb5415cfba71adcfe07b9fd8819f. Format JSON v1, 11 tabel, 131 baris tingkat atas. Revisi terbaru yang ditemukan 16 Desember pukul 17.37 WIB. Waktu file dan hash tidak membuktikan persetujuan atau kesamaan dengan database aktif. Dibanding ekspor ETL 14 Desember, satu News dan satu Portfolio berubah. Snapshot dipakai hanya untuk diagnosis.

- Ada 64 News terbit, 49 Portfolio, 6 Products, 1 katalog, 1 Service Content, 6 Service Landings, homepage, about, contact settings, careers page dan 0 lowongan. Slug News, Portfolio dan landing unik per koleksi. Ketiga relasi featured dan sepuluh relasi layanan cocok. Enam slide tersedia, satu dengan gambar dan lima berlatar desain.
- **Selisih 64 versus 5 News** dapat menyebabkan halaman statis berbeda dari API, 404 dan sitemap tidak cocok. Jangan menyimpulkan cukup menambah 59 baris. Verifikasi seluruh identitas, relasi, versi konten dan pasangan media sebelum menentukan perubahan data terpisah.
- 113 detail dinilai satu bahasa oleh aturan aplikasi. Dari 226 URL detail, 113 fallback noindex, follow dengan canonical ke bahasa sumber. Dua detail, digital-signage-bukan-sekedar-layar dan letter-sign-kuta-mandalika, memiliki isi ID dan EN yang sama tanpa source_language eksplisit. Aplikasi memilih EN sebagai canonical dan ID menjadi fallback. Tinjau sumber sebenarnya termasuk artikel berbahasa Inggris yang memakai kolom dasar. Jangan membuat terjemahan otomatis. [Review editorial](../artifacts/release-audit-20261217/seo-review.csv) mencatat 62 artikel tanpa judul SEO manual, 8 tanpa deskripsi manual, 5 tanpa cover dan 49 Portfolio memakai judul sebagai alt.
- [260 hasil render](../artifacts/release-audit-20261217/pages.json) lulus pemeriksaan respons, canonical, hreflang, title, deskripsi, Open Graph, JSON-LD yang dapat diparse, robots dan origin. [Sitemap runtime](../artifacts/release-audit-20261217/sitemap.xml) berisi 147 URL indexable, yaitu 34 statis dan 113 detail. Robots mengizinkan publik, memblokir /admin, dan header admin noindex, nofollow. Tidak ada canonical atau redirect menuju staging. String staging di JS merupakan pengecekan hostname untuk noindex. Hasil ini tidak membuktikan kualitas editorial atau indeks Google aktual.

## Redirect dan media

[Inventaris](wordpress-url-inventory.csv) berisi 636 URL. Sebanyak 426 mapping unik ke 217 tujuan, 202 menunggu keputusan, 7 berstatus archive_private dan 1 root dengan negosiasi bahasa. Perlakuan historis LMS wajib ditinjau ulang. [Daftar 202 URL](../artifacts/release-audit-20261217/pending.csv) terdiri dari 76 media, 80 query dan 46 halaman/arsip/taksonomi. Tanpa kebijakan pengganti, URL tersebut berisiko 404. Jangan mengarahkan semuanya ke homepage.

- [852 pemeriksaan GET/HEAD](../artifacts/release-audit-20261217/routes.json) menghasilkan satu 301 persis sesuai mapping, diikuti 200, tanpa loop atau chain. Pengujian tambahan memanggil runtime PHP paket secara lokal dengan pembaca snapshot, indeks media SQLite dalam memori, file media aktual dan pemeriksaan keberadaan aset statis. Apache resmi menguji jalur non-managed dengan fixture. Ini belum merupakan UAT HTTP production.
- [94 mapping ke 47 URL fallback](../artifacts/release-audit-20261217/fallback-mappings.json) berakhir di 200 noindex. Tinjau keputusan bahasa dan arahkan ke canonical yang disetujui bila tepat. Audit staging historis mencatat 92 fallback. Jangan menerapkan angka lama ke snapshot ini.
- 138 referensi aset lokal unik teridentifikasi, 127 media terkelola dan 11 file statis tersedia setelah decoding URL. Seluruh 127 file arsip cocok dengan hash manifest, dan 254 pemeriksaan GET/HEAD lokal lulus. SHA-256 wordpress-media-private.zip 0e3bf9fa74280098ecf5c71793ce4aab854e669ff0345b4734e4d5dc1c5ffe71. Ketersediaan metadata dan storage produksi belum terverifikasi.
- [169 URL sumber WordPress](../artifacts/release-audit-20261217/old-media.json) merespons HEAD 200. Dari [93 yang dipetakan](../artifacts/release-audit-20261217/media-mapped.json), 85 identik byte demi byte, 8 berbeda encoding/ukuran dengan selisih RMS RGB 0,31–1,46 dari 255 pada 64×64. Sebanyak [76 sisanya](../artifacts/release-audit-20261217/media-crosscheck.json) masih hidup dan tidak memiliki padanan berukuran sama dalam paket atau media privat. Kemiripan visual dan kebijakan retensi 76 file belum ditetapkan.
- Dari lima sumber yang dahulu tidak dimigrasikan, dua Display Daily memberikan 403, OAAA berakhir 404, MediaVillage mengembalikan JPEG 200 dan video kalibrasi 200 berukuran 2.402.557 byte melebihi 2 MiB. Tidak ada materi yang diimpor. Tinjau izin, pengganti atau persetujuan penghilangan.

## Hosting dan keamanan

[Google DNS dan Cloudflare](../artifacts/release-audit-20261217/dns-public.json) sama-sama mengembalikan 103.28.12.221 untuk apex, www, LMS, UAI dan Smartroom. [Pemeriksaan langsung](../artifacts/release-audit-20261217/https.json) menemukan WordPress 200 dan www 301 ke apex dengan PHP/7.4.33. Resolver lokal juga mengembalikan AAAA 2001:df0:2fc:99::166 pada apex dan www. Jalur IPv6 belum diuji terpisah. LMS, UAI dan Smartroom gagal TLS dengan DEPTH_ZERO_SELF_SIGNED_CERT. Belum ada bukti sertifikat tepercaya atau fungsi aplikasi di ketiga host. Hasil pengambilan web tersimpan sempat menampilkan halaman suspended, sementara GET/HEAD langsung berhasil. Periksa konsistensi akses lintas jaringan.

PHP lokal 8.4.28 dan Apache lokal lulus. PHP dispatcher 8.4, isolasi versi legacy, rewrite, CSP, header dan ACME pada Qwords perlu bukti hosting. Aplikasi memakai /api/ same-origin. Review kode menemukan validasi password dan role admin, regenerasi session ID, pemeriksaan session_version, cookie Secure HttpOnly Strict, idle 30 menit dan umur 12 jam, origin dan token CSRF, limit login IP/email, validasi tipe MIME, ekstensi, dimensi dan kuota upload. Proteksi root dan file privat diuji lokal. Pastikan deepl_auth_key tetap kosong agar translationEnabled=false. Tidak ada akses untuk membaca config privat production.

## Hasil tes akhir

| Pemeriksaan | Lulus | Gagal | Dilewati |
|---|---:|---:|---:|
| npm ci, lint, typecheck | 3 | 0 | 0 |
| Vitest, 25 file | 88 | 0 | 0 |
| npm run test:qwords termasuk Apache dan HTTP MariaDB | 70 | 0 | 0 |
| MariaDB 10.11.19, pemeriksaan 003 terpisah | 12 | 0 | 0 |
| Playwright SPA lokal | 7 | 0 | 0 |
| Playwright Qwords, salinan staging lokal | 7 | 0 | 0 |
| Chromium kandidat, 34 path pada 1440 dan 390 px | 68 | 0 | 0 |
| Lighthouse lokal, 5 URL SPA fixture | 5 | 0 | 0 |
| Build production, packaging, verifier ZIP, validator redirect | 4 | 0 | 0 |
| Performance budget | 4 | 0 | 0 |
| npm audit penuh dan runtime | 2 | 0 | 0 |

Jumlah perintah, tes dan URL dipisahkan. Tidak dijumlahkan sebagai satu suite. npm ci memasang 577 paket. Audit penuh dan runtime nol kerentanan terlapor. Ada peringatan deprecation ESLint dan whatwg-encoding serta kebijakan install script esbuild. Build berhasil. Budget gzip JavaScript 122,8/125 KiB, CSS 19,8/22 KiB, hero 43,4/60 KiB dan transfer awal 216,3/220 KiB. Lighthouse mencatat 100 untuk performance, accessibility, best practices dan SEO pada kelima URL fixture, bukan pengukuran lapangan.

Percobaan awal terkendala izin sandbox esbuild/Apache dan folder induk bootstrap MariaDB. Pengulangan pada salinan terisolasi dengan akses lokal yang sesuai lulus. Playwright resmi memakai data uji terpisah, tanpa memasukkannya ke ZIP. [Chromium kandidat](../artifacts/release-audit-20261217/browser-candidate.json) memakai file produksi lokal, CSP paket dan respons API dari snapshot. Pemeriksaan memuat halaman, memeriksa canonical, indeks, overflow horizontal, gambar dan error JS. Tidak ada pengujian tulis pada hosting. Validasi SEO resmi berjalan dalam build:qwords. Tes ETL yang membutuhkan dump dan perubahan data tidak dijalankan ulang. [Log MariaDB](../artifacts/release-audit-20261217/maria.log) · [Vitest](../artifacts/release-audit-20261217/vitest.log) · [SPA](../artifacts/release-audit-20261217/spa.log) · [Qwords](../artifacts/release-audit-20261217/qbrowser.log)

## Keputusan

Tahan rilis sampai pemilik mengesahkan ekspor dan paritas data/media, memutuskan URL serta bahasa, dan Qwords membuktikan PHP, vhost dan TLS. Pastikan backup terakhir dapat dipulihkan, kapasitas cukup dan replika final lulus. Bangun ulang, verifikasi hash baru serta minta persetujuan cutover. Jangan sekadar mengganti nama ZIP kandidat.
