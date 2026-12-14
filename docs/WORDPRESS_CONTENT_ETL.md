# Migrasi konten WordPress Visitiga Media

## Status

Migrasi dilakukan pada salinan MariaDB lokal. Sumbernya dump WordPress dari 14 Desember 2026 dan arsip file WordPress yang sudah diunduh. Database CMS tujuan berasal dari dump staging yang terotorisasi. Staging dan production hosting tidak menerima perubahan. Rilis produksi tetap menunggu review konten di staging, penyelesaian media, dan gate Qwords yang sudah ditetapkan.

## Ekstraksi dan transformasi

- Prefix sumber adalah `vg_`. Ekstraksi SELECT membaca konten `post` dan `dt_portfolio` yang terbit dan terbuka, author display name, timestamp GMT, Yoast SEO, taxonomy, featured ID, serta lampiran publik yang digunakan. Archive `/project/` menjelaskan selisih antara 50 URL portfolio sebelumnya dan 49 record proyek. Kredensial, hash password, draft, revisi, komentar WordPress, sesi, dan data plugin privat tidak masuk output.
- Jumlah target adalah 64 News dan 49 Portfolio. ID memakai namespace deterministik berdasarkan ID WordPress. Slug asli yang valid tetap dipakai, termasuk slug lebih dari 100 karakter yang berada dalam batas 120 karakter CMS. Perubahan timestamp selama edit mempertahankan waktu publikasi asli apabila tanggalnya tidak diganti.
- The7 menyimpan proyek sebagai `dt_portfolio`; WPBakery dan shortcode The7 menyimpan media dan layout di dalam konten. Toolbar layout dikonversi ke HTML; heading, paragraf, daftar, tabel, links, caption, gambar galeri dan video yang didukung dipertahankan. Galeri/isi proyek memakai kolom `overview` yang sudah ada, dengan editor Summernote dan sanitizer yang sama seperti artikel. Atribut presentasi dan runtime plugin tidak dibawa.
- Tanggal pelaksanaan diisi hanya dari label tanggal yang dikenali pada isi proyek. Label tanggal asli tetap ada di isi proyek. Klien diambil dari label eksplisit. SEO title, description, alt dan focus keyword mengikuti batas CMS; metadata sumber yang tersedia dicatat pada inventaris sehingga nilai yang terlalu panjang dapat ditinjau ulang.
- Enam Products dan Product Catalogue tetap identik. Relasi dipindahkan berdasarkan slug yang sama atau ID WordPress dari crosswalk yang sudah dibuktikan. Sepuluh posisi service landing dan tiga posisi featured homepage dipertahankan. Hanya ID referensi homepage yang diperbarui, dengan timestamp dan konfigurasi lain dipertahankan.

| Koleksi | Sebelum | Hasil lokal | Catatan |
|---|---:|---:|---|
| News | 5 dummy | 64 asli | 59 memiliki cover pilihan dari sumber; 5 tanpa cover asli yang tersedia. |
| Portfolio | 49 dummy | 49 asli | Semua memiliki gambar. Sebanyak 24 menyimpan bulan dan tahun dari label tanggal sumber, dan 22 menyimpan nama klien yang berlabel eksplisit. |
| Products | 6 asli | 6 asli | Semua field snapshot cocok sebelum dan sesudah. |

## Media dan terjemahan

Paket media berisi 127 file unik dan manifest. Media disimpan secara fisik menggunakan SHA-256 dari path logis `imported/UUID.ext`, dengan SHA-256 isi, MIME, ukuran dan visibility tercatat di `site_media`. Gambar besar yang perlu dikecilkan dikonversi ke WebP hingga 1.800 piksel dengan kualitas 84. File ZIP aplikasi dan arsip media terpisah.

Lima referensi belum dapat dimigrasikan dari backup. Empat gambar berasal dari host eksternal dan tidak punya salinan yang cocok dalam backup. Satu video kalibrasi berukuran 2.402.557 byte melampaui batas CMS 2 MiB. URL sumber yang gagal dihilangkan dari markup publik sehingga halaman tidak meminta file yang rusak. Lima artikel tanpa gambar cover yang sah tetap memakai konten aslinya. Operator perlu menyediakan media pengganti yang berizin atau menyetujui penggunaan konten tanpa media tersebut.

Sebanyak 113 draft terjemahan tersimpan di JSON privat. Draft dibuat dengan model on-device Chrome dan tidak dimasukkan ke snapshot publik. Bahasa sumber diperkirakan untuk draft saja. Ada 44 record yang bahasa sumbernya perlu dicek manual. Tinjau teks, fakta teknis, istilah dan caption sebelum memasukkan versi yang disetujui melalui `content_id`/`content_en`. Untuk sumber Indonesia, salin sumber asli sebagai locale Indonesia sebelum mengganti isi dasar dengan terjemahan Inggris yang telah disetujui melalui editor. Selama review, halaman memakai konten sumber. [Dokumentasi Chrome Translator](https://developer.chrome.com/docs/ai/translator-api)

## SEO dan validasi lokal

- Inventaris mencakup 636 URL, dengan 426 mapping 301 dan 202 URL yang masih perlu keputusan. Semua 124 sumber redirect yang disetujui sebelumnya dipertahankan, termasuk 85 baseline. Tujuan yang sebelumnya menunjuk dummy diperbarui ke record asli. Ada 176 aturan yang menunjuk media terkelola berdasarkan identitas byte pada backup. Endpoint memeriksa bahwa tujuan media masih tersedia sebelum mengirim 301. Kategori tanpa halaman yang setara tidak dibuatkan 301.
- Pada uji terisolasi, port database WordPress tidak menerima koneksi dan folder upload sumber disisihkan. MariaDB CMS baru melayani 226 halaman detail ID/EN dan 127 file media termasuk pemeriksaan checksum GET serta status HEAD. Sitemap memuat halaman detail. Uji GET/HEAD untuk redirect detail dan media lulus. Chromium merender gambar artikel dan gambar serta tabel galeri proyek dari storage CMS. CRUD News dan Portfolio lulus melalui API. Tidak ada tabel WordPress pada database CMS.
- Prerender staging lulus untuk 34 halaman statis dan preview SPA fixture untuk 38 halaman. ZIP aplikasi dan ZIP media lulus pemeriksaan integritas. ESLint, typecheck, Vitest 88/88, Qwords 66/66 tanpa skip, browser Qwords 6/6, browser SPA 5/5, Lighthouse lima URL, dan performance budget lulus. Audit npm runtime dan penuh melaporkan nol temuan saat diperiksa.
- Dua ZIP berukuran sekitar 90,9 MB gabungan. Menyimpan keduanya di hosting sambil mengekstrak aplikasi dan media memerlukan sekitar 186,3 MB sebelum overhead, backup dan rollback. App memakai 501 inode deploy dan media menambah 127 file. Ukur ulang headroom inode DirectAdmin sebelum upload.

## Artefak handoff

| Deliverable | Lokasi lokal |
|---|---|
| Inventaris sumber dan laporan News/Portfolio per ID | `artifacts/wordpress-content-migration/source-inventory.json` |
| Taxonomy dan category mapping | `artifacts/wordpress-content-migration/categories.json` |
| Relasi service landing, homepage dan alias | `artifacts/wordpress-content-migration/relationship-review.json` |
| Manifest media dan pengecualian | `artifacts/wordpress-content-migration/media-manifest.json`, `missing-or-unsupported.json` |
| Daftar review dan draft terjemahan | `artifacts/wordpress-content-migration/translation-review.json`, `translation-drafts.private.json` |
| Patch MariaDB dan rollback | `artifacts/wordpress-content-migration/apply.sql`, `rollback.sql` |
| Inventaris SEO dan redirect | [Inventaris](wordpress-url-inventory.csv) dan [mapping](wordpress-redirects.json) |
| Snapshot publik | `artifacts/qwords-wordpress-content-export.json` |
| Aplikasi staging dan paket media privat | `artifacts/qwords-staging.zip` dan `artifacts/wordpress-content-migration/wordpress-media-private.zip` |
| Checksum | `artifacts/wordpress-content-migration/SHA256SUMS.txt` dan `artifacts/qwords-staging.zip.report.json` |
| Validasi | `artifacts/wordpress-independent-acceptance.log`, `qwords-wordpress-regression.log`, `wordpress-migration-browser.log`, dan laporan audit npm migrasi |

## DirectAdmin, staging saja

1. Verifikasi SHA-256 secara lokal. Simpan backup database staging, konfigurasi privat, storage media dan versi aplikasi lama. Catat kuota serta daftar file sebelum perubahan. Konfirmasi isi dummy masih sesuai snapshot baseline dan gunakan instans staging yang benar-benar terisolasi dari produksi. SQL abort bila ada perubahan pada table yang akan disentuh atau komentar yang terhubung.
2. Ekstrak ZIP media di luar document root. Di File Manager, salin isi folder `media/` ke direktori `media_path` CMS staging yang sudah dikonfigurasi. Pertahankan nama hash fisik, hak akses minimum, ownership, dan media existing. Jika nama sudah ada dan checksum berbeda, hentikan. Jangan menyalin manifest atau patch ke document root. Biarkan publikasi media terjadi melalui CMS setelah baris `site_media` diterapkan.
3. Di phpMyAdmin pastikan database staging yang dipilih. Impor `apply.sql` yang berisi patch data, bukan dump WordPress. Patch memakai blok transaksi MariaDB dan format delimiter CLI/phpMyAdmin. Verifikasi dukungannya pada versi panel sebelum jendela perubahan. Jangan mengeksekusi patch apabila langkah backup atau verifikasi media gagal.
4. Tempatkan mapping JSON dalam konfigurasi privat CMS dan pasang ZIP aplikasi staging melalui prosedur DirectAdmin. Simpan konfigurasi, session dan media existing di sibling privat. Uji News, Portfolio, galeri, link dokumen, media Range, preview bilingual dan pengeditan Summernote. Uji redirect dengan GET dan HEAD, canonical, hreflang dan sitemap. Tinjau laporan media serta terjemahan sebelum menyetujui promosi.

## Rollback File Manager dan MariaDB

1. Jeda edit di staging dan cadangkan kondisi saat ini. Jalankan `rollback.sql` pada database staging yang sesuai. Guard rollback menolak penimpaan jika konten atau relasi hasil migrasi sudah berubah, termasuk saat terdapat komentar yang terhubung. Dalam kondisi itu gunakan backup dan tinjau perubahan secara manual.
2. Pulihkan aplikasi serta mapping privat sebelumnya. Setelah rollback SQL sukses, gunakan manifest untuk memindahkan file media migrasi yang sudah tak direferensikan ke arsip privat. Jangan memindahkan media existing. Verifikasi halaman dan endpoint sebelum membuka kembali staging.

## Menjalankan ulang secara lokal

1. Pulihkan backup WordPress pada MariaDB loopback khusus source dengan nama berakhiran `_source_test`. Gunakan akun SELECT untuk `php scripts/wordpress-extract.php PRIVATE_CONFIG vg_`. Matikan instans sumber usai ekspor.
2. Gunakan `tar -tf` untuk mengindeks arsip. Jalankan `node scripts/wordpress-transform.mjs plan SOURCE_JSON ARCHIVE_INDEX WORK`. Ekstrak hanya anggota yang tercantum dalam `requested-files.txt` ke `WORK/uploads`. Jalankan perintah yang sama dengan mode `transform`. Gunakan direktori kerja privat di workspace.
3. Jalankan `scripts/wordpress-redirects.mjs` dengan mapping dan inventaris pra-ETL sebagai baseline. Gunakan `scripts/test-wordpress-target.ps1` dengan dump CMS yang terotorisasi. Runner menguji dry-run, apply, replay, rollback dan replay kembali pada target loopback. Runner memindahkan folder upload sumber selama uji HTTP. `scripts/wordpress-pack-media.php` memverifikasi hash tiap anggota arsip.
4. Untuk draft opsional, jalankan `scripts/wordpress-translation-drafts.mjs` menggunakan Chrome desktop yang mendukung model on-device. Periksa kelengkapan draft sebelum menyerahkan ke operator.
