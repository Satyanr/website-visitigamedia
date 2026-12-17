# Rekonsiliasi konten CMS · 17 Desember 2026

**NO-GO untuk import production dan rilis.** Paket review hanya memuat pilihan aditif. Tidak ada perubahan hosting. Pemeriksaan DNS, SSL, PHP hosting dan cutover ditunda sesuai arahan hingga 18 Desember 2026 pukul 13.00 WIB. Tidak ada pekerjaan terjadwal atau persetujuan implisit.

[Runbook import](CMS_SYNC_RUNBOOK.md) · [Hasil audit sebelumnya](RELEASE_AUDIT_20261217.md) · [Runbook cutover terpisah](DIRECTADMIN_CUTOVER_20261217.md)

## Bukti dan batas data

Repository main pada fbe6359. Saat mulai, DIRECTADMIN_CUTOVER_20261217.md dan RELEASE_AUDIT_20261217.md sudah ada dan belum dilacak. Keduanya dipertahankan. Backup phpMyAdmin lokal dibaca sebagai data dengan daftar tabel dan kolom terbatas. Tidak ada eksekusi dump, pemuatan hash admin asli, data operasional, kunci atau koneksi langsung ke hosting. Dua database MariaDB 10.11.19 baru memakai schema lokal 001–003.

| Sumber lokal | Waktu | SHA-256 |
|---|---|---|
| visitiga_webcms_prod (1).sql | 17 Des 13.51 sesuai header | 4e0e529a22ed310de7c7ac10dd9bdc132898f85396f21b9138caab2ad0699281 |
| visitiga_webcms_stage.sql | 16 Des 20.02 sesuai header | a5e3918e197345bd3c5b9f5fdf7cf840d1aa7f39e3626a9aa5641ca8a88ca943 |
| artifacts/qwords-content-export.json | modifikasi 16 Des 20.12.18 WIB | 03d13b749b6157bb1f2c18300355c741b2e7eb5415cfba71adcfe07b9fd8819f |

Backup produksi terbaru yang ditemukan mendahului 003 dan merekam versi 1–2. Operator melaporkan 003 sudah diterapkan. Jangan menjalankannya lagi. Data live sesudah backup belum diketahui. Ekspor JSON v1 berukuran 377.036 byte tidak menyertakan waktu ekspor, host atau bukti persetujuan. Revisi termuda 16 Desember 17.37.30 WIB. Fungsi resmi export_content pada replika staging menghasilkan data yang sama setelah decoding. Seluruh 131 baris dan 10 relasi sesuai setelah normalisasi JSON dan waktu. Ini bukti kecocokan dengan backup tersebut. Status ekspor terbaru dan persetujuan tetap terbuka.

## Keputusan data

[Inventaris sumber](../artifacts/content-sync-20261217/source.csv) · [Baseline](../artifacts/content-sync-20261217/existing.csv) · [Perbedaan per kolom](../artifacts/content-sync-20261217/conflicts.csv) · [Lima News](../artifacts/content-sync-20261217/news-existing.csv)

| Bagian | INSERT kandidat | UPDATE ditahan | UNCHANGED | CONFLICT |
|---|---:|---:|---:|---:|
| News | 56 | 0 | 0 | 8 |
| Portfolio | 0 | 0 | 0 | 49 |
| Homepage | 0 | 1 | 0 | 0 |
| Produk, katalog, layanan, landing, about, kontak, careers page | 0 | 0 | 17 | 0 |
| Relasi landing dan Portfolio | 0 | 0 | 0 | 10 |
| Total sumber | 56 | 1 | 17 | 67 |

Inventaris baseline terpisah memiliki 82 entri termasuk relasi, 65 SKIP dan 17 UNCHANGED. Jangan menjumlahkan kedua sisi. Tidak ada penerapan UPDATE. Seluruh baris lama tetap dipertahankan. Perbandingan menggunakan ID, slug, posisi, status, relasi, timestamp dan SHA-256 JSON berurutan rekursif per baris, termasuk hash bahasa ID/EN. Identitas tidak ditentukan oleh kemiripan judul.

- Semua 64 News memiliki published_at di backup staging, 0 draft News ditemukan. Seluruh 64 ID dan slug cocok dengan inventaris post WordPress, demikian juga 49 proyek dt_portfolio. Tidak ditemukan penanda fixture umum pada slug/judul sumber. Ekspor publik sendiri tidak dapat dipakai untuk mencari draft tersembunyi. Draft terjemahan privat tidak dimasukkan. Semua pilihan berstatus HOLD.
- Kelima News baseline masih published, cocok dengan baseline historis yang disebut dummy pada dokumentasi ETL. Tidak ada kecocokan ID, slug atau isi persis dengan 64 sumber. Tiga pasangan bertema serupa mengenai digital signage, iklan digital dan LED indoor/outdoor ditahan. Dua lainnya mengenai MotoGP dan dampak teknologi lintas sektor tidak punya padanan yang terbukti. Tidak ada penghapusan atau perubahan status.
- Selain tiga kemungkinan padanan, dua artikel berjudul The future of digital out-of-home marketing memiliki isi berbeda. Artikel Smart City dan Weave Connect memiliki isi persis sama. Artikel ilusi 3D memuat iframe YouTube yang memerlukan review. Kelimanya ditahan. Lima artikel kandidat tanpa cover tetap kosong sesuai sumber, tidak diberi gambar otomatis.
- Portfolio memiliki 0 kecocokan ID dan 36 slug sama. Sebelas kandidat memiliki crosswalk ETL tetapi slug lama masih dimiliki baris existing. Tinjau Paskal/Pascal 23 terpisah. Chelsea’s Birthday Party dan Rental LED Event 1 tidak mempunyai bukti identitas yang cukup. Pasangan ini di CSV hanya petunjuk review. Ada dua pasang judul Portfolio berulang. Tahan seluruh Portfolio. Untuk padanan yang dibuktikan, rencanakan pembaruan khusus dengan mempertahankan UUID lama, lalu petakan ulang relasi pada replika setelah persetujuan.
- [11 alias staging](../artifacts/content-sync-20261217/aliases.csv) tidak boleh mengambil slug aktif. Backup production tidak memiliki baris alias Portfolio, dan tabel alias News belum ada saat backup. Jumlah alias News sesudah 003 dilaporkan nol. Semua alias existing dilindungi. Sepuluh posisi relasi sudah terisi dan tiga featured ID berbeda. Satu-satunya perubahan homepage adalah featured_portfolio_ids. Enam hero, enam Product, katalog dan enam Service Landing tanpa relasi cocok. Careers jobs kosong.

## Media dan SEO

[Manifest keputusan 127 media](../artifacts/content-sync-20261217/media-decisions.csv) · [Arsip ETL privat](../artifacts/wordpress-content-migration/wordpress-media-private.zip) · [Media bermasalah](../artifacts/wordpress-content-migration/missing-or-unsupported.json)

Semua 127 file dirujuk dan cocok dengan MIME aktual, ukuran, SHA-256, path dan metadata publik staging. Arsip asli digunakan kembali, tanpa mengambil media eksternal. Target fisik adalah media_path/SHA256(path logis), bukan nama sumber. Tujuh entri media produksi tidak bertabrakan dan tetap utuh pada simulasi. Ketersediaan fisik hosting tidak dapat dipastikan dari dump. Tidak ada URL staging pada snapshot. Selain 127 file, 11 aset statis tersedia pada audit paket sebelumnya. Dua gambar Display Daily, satu OAAA, satu MediaVillage dan video kalibrasi di atas 2 MiB tetap di luar ETL. Lihat hasil sebelumnya, tidak diunduh ulang.

Jika 56 artikel dipilih seluruhnya, diperlukan 66 file. Pilihan redirect terpisah mencakup 91 file, 58 bertumpang tindih dan 33 tambahan. Gabungan simulasi 99 file baru. Sebanyak 28 lainnya ditahan. Flag INSERT/SKIP di media.csv mengacu tahap artikel. Kolom redirect_candidate di media-decisions.csv menunjukkan cakupan tahap opsional. Pastikan hak penggunaan per file sebelum persetujuan.

[426 mapping](../artifacts/content-sync-20261217/redirect-impact.csv) · [42 mapping gagal](../artifacts/content-sync-20261217/blocked-42.csv) · [94 fallback](../artifacts/content-sync-20261217/fallback.csv) · [202 URL keputusan](../artifacts/content-sync-20261217/pending-202.csv)

| Skenario lokal | Satu 301 ke 200 | Gagal | Skip |
|---|---:|---:|---:|
| Tambah semua 56 kandidat artikel | 324 | 102 | 0 |
| Tambah juga media redirect terpilih dalam simulasi | 384 | 42 | 0 |

Baseline menunjukkan 154 mapping detail tanpa slug tujuan, 176 tanpa metadata media, 72 ke slug yang dimiliki ID Portfolio berbeda, serta 24 ke rute/aset statis. Dua simulasi menguji GET dan HEAD melalui runtime PHP dengan MariaDB lokal dan file. Status aset statis ditentukan dari ketersediaan file. Ini bukan pengukuran jaringan hosting. Sisa 42 respons 404 terdiri dari 16 mapping ke 8 News dan 26 ke 13 Portfolio. Bahkan di antara 384 yang mencapai 200, 72 membutuhkan bukti relevansi proyek. Jangan menerbitkan aturan semata-mata karena status HTTP.

Sebanyak 94 mapping ke 47 URL fallback berasal dari snapshot penuh, 70 terkait konflik ID Portfolio dan 24 target belum ada. Dua record dengan terjemahan identik, digital-signage-bukan-sekedar-layar dan letter-sign-kuta-mandalika, dipilih EN secara otomatis oleh aturan lama. Tetapkan bahasa sumber secara manual setelah review, lalu arahkan 301 ke target relevan dan indexable. Pertahankan noindex, follow untuk fallback. Tidak ada perubahan copy, bahasa, canonical atau mapping dalam pekerjaan ini.

Prioritas 202 URL merupakan rekomendasi berdasarkan risiko kehilangan akses, tanpa data trafik. P0 mencakup 76 media aktif pada audit sebelumnya dan 69 query terkait. P1 mencakup 38 taksonomi. P2 mencakup 19 halaman, arsip serta query lainnya. Periksa backlink, trafik dan padanan, lalu putuskan per kelompok. Hindari pengalihan massal ke homepage.

## Importer dan pengujian

Importer lama import.php mencoba INSERT lalu rollback saat dry-run, mengharapkan tabel datar dan media bermapping URL lama. File serta metadata dapat masuk sebelum transaksi konten. Jalur Portfolio memanggil check_portfolio_slug yang sudah digantikan check_detail_slug. Patch ETL lama menghapus data baseline. Keduanya tidak dipakai untuk sinkronisasi ini.

CLI baru memakai validasi dan fungsi database resmi. Hanya INSERT untuk News, Portfolio yang dipilih dan metadata media, tanpa memperbarui ID, relasi atau alias. Paket saat ini tidak menawarkan Portfolio. Dry-run memakai transaksi read-only. Konflik seleksi memblokir seluruh tahap. Penempatan file eksklusif terpisah, sehingga file yang sudah ditempatkan dapat dideteksi setelah kegagalan transaksi. CLI tidak mendeteksi kesamaan makna, sehingga review editorial tetap wajib.

| Pemeriksaan | Lulus | Gagal | Skip |
|---|---:|---:|---:|
| ESLint dan typecheck | 2 | 0 | 0 |
| Vitest, 25 file | 88 | 0 | 0 |
| npm run test:qwords termasuk Apache dan MariaDB | 70 | 0 | 0 |
| Tes 003 terpisah | 12 | 0 | 0 |
| Tes CLI baru pada database kosong | 11 | 0 | 0 |
| Simulasi backup, transaksi, konflik, verifikasi dan media | 28 | 0 | 0 |
| Prerender statis | 34 | 0 | 0 |
| Browser lokal desktop dan mobile | 68 | 0 | 0 |

[Log suite](../artifacts/content-sync-20261217/qwords-final.log) · [Simulasi](../artifacts/content-sync-20261217/simulation.log) · [Diff simulasi](../artifacts/content-sync-20261217/simulation-plan.json) · [Browser](../artifacts/content-sync-20261217/browser.json)

Regresi mencakup CRUD News, CRUD Portfolio sintetis dan perubahan slug, redirect lama, draft dan konflik. Data uji admin, hash, inquiry dan alias sintetis tetap utuh. Tidak ada perubahan config atau versi. Simulasi memicu kegagalan SQL setelah metadata dan sebagian INSERT, memverifikasi rollback, lalu apply ulang dan replay. Jumlah 61 News dan 49 Portfolio merupakan hasil skenario maksimal kandidat saat ini, bukan target production. API hasil simulasi dipakai untuk prerender. Sitemap runtime dan build mempunyai 150 URL identik. Browser memeriksa 34 halaman pada dua lebar dengan respons data lokal. Angka regresi tidak mencakup 42 mapping gagal di atas.

## Berkas dan keputusan akhir

- Baru di repository: server/qwords/tools/content-sync.php, tests/qwords/content-sync.php, docs/CMS_SYNC_RUNBOOK.md dan laporan ini.
- Diubah di repository ialah scripts/test-qwords-mariadb.ps1 untuk tes CLI pada database terpisah dan tests/qwords/mysql.test.mjs untuk CRUD serta redirect Portfolio sintetis.
- Paket lokal [CMS-SYNC-REVIEW-NO-GO.zip](../artifacts/content-sync-20261217/CMS-SYNC-REVIEW-NO-GO.zip), 195.623 byte, SHA-256 e7161f5a02c58e2443db9957b0a5bd699ed4c511741b86f96d95c6e7200b641d. Seluruh 27 anggota terverifikasi. Kode runtime memakai hash dummy tetap untuk mitigasi perbedaan waktu login, tanpa hash akun asli atau config privat. Paket media terpisah. Tidak ada ZIP website final.
- Hasil audit lokal dan file kerja berada di artifacts/content-sync-20261217/ serta .qwords-test/sync17/ yang diabaikan Git. Jangan mengunggah direktori kerja, log atau salinan backup.

Tunggu persetujuan sumber, keputusan per UUID dan media, pemeriksaan terkini melalui [inventory.sql](../artifacts/content-sync-20261217/inventory.sql) dan [verify.sql](../artifacts/content-sync-20261217/verify.sql), serta simulasi ulang setelah penyelesaian konflik. Persetujuan import dan persetujuan cutover merupakan keputusan terpisah.
