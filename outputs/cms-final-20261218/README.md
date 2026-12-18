# Visitiga Media · Paket lokal 18 Desember 2026

**GO untuk simulasi lokal. NO-GO untuk impor production dan cutover.** Tunggu konfirmasi resmi penyelesaian migrasi Qwords, verifikasi tujuan cPanel dan persetujuan operator. Pengguna mengonfirmasi DNS dan HTTPS telah lulus pemeriksaan awal. WordPress masih aktif. Simulasi tidak menghubungi hosting.

Paket ini **menggantikan** delta 17 Desember dari baseline yang sama. Jangan jalankan keduanya berurutan. Bila paket lama sudah diterapkan, buat delta baru setelah merekonsiliasi keadaan aktual. Jangan ubah hash yang ditolak.

[Keputusan 21 News dan 97 URL](KEPUTUSAN.md) · [Workbook](Keputusan-CMS.xlsx) · [Snapshot CMS](snapshot.json) · [Hasil tes](validation.json) · [Daftar checksum](SHA256SUMS.txt)

## Sumber dan keputusan

Ekspor staging 16 Desember dikonfirmasi tidak berubah. SHA-256 `03d13b749b6157bb1f2c18300355c741b2e7eb5415cfba71adcfe07b9fd8819f`. Pengguna mengonfirmasi izin serta validasi News, Portfolio dan 127 media WP. Replika memakai isi publik backup 17 Desember dan struktur MariaDB lokal schema 003. Data pengguna admin dan kontak untuk simulasi bersifat sintetis. Backup yang dipakai untuk rekonsiliasi mendahului 003. Operator mengonfirmasi versi production telah 003.

| Komponen | Keadaan akhir simulasi |
|---|---|
| News | 64 terbit. Lima lama tetap, termasuk tiga MERGE. Dari 64 sumber staging, 59 INSERT, 3 MERGE dan 2 konsolidasi. |
| Portfolio | 50 proyek. Sebanyak 48 MERGE, satu proyek lama tetap utuh dan satu INSERT. |
| Identitas | UUID, judul, slug, tanggal terbit, created_at dan sampul lama tetap. Tanggal updated_at revisi dan created_at media baru memakai 18 Desember 2026 pukul 06.00 UTC sebagai penanda paket. |
| Relasi | 10 posisi layanan dan 3 pilihan beranda tetap. Ada 6 alias News dan 12 alias Portfolio. |
| Bahasa | 12 artikel berbahasa sumber EN. Pilihan manual, translationEnabled=false. Ada 120 detail canonical dan 108 fallback noindex. |
| Data lain | 19 tabel di luar penulisan dan 7 metadata media lama identik pada replika. |

- [News yang diperiksa ulang](news-review-21.json) mencakup 19 INSERT dan dua konsolidasi. WP 55077 memiliki isi dan tiga foto yang identik dengan WP 2355. Kedua URL lama mengikuti isi Weave yang benar. WP 55149 diwakili WP 55092 yang lebih lengkap. Slug kedua kandidat menjadi alias. Tidak ada artikel ganda.
- WP 2184 membahas LG SoC. Judul dan slug artikel baru diperjelas dan slug asal menjadi alias. WP 55179 menggunakan batas kategori AS serta pembanding statis di China sesuai [WARC, 29 Januari 2025](https://www.warc.com/en/article/the-big-picture%3A-digital-ooh-2025-dbe50f0191c84a4c81232f6747d82d14). Angka 2025 ditulis sebagai proyeksi. WP 55138 memakai contoh pencahayaan praktis tanpa persentase yang tidak didukung. WP 2244 memakai tautan YouTube HTTPS tanpa iframe. Empat hotlink di luar backup tidak digunakan. Gambar dan teks keterangan kosong tidak ditambahkan.
- Paskal 23 dan Pascal 23 memperlihatkan foto atrium yang sama. Selisih piksel RMSE 6,52 dibandingkan 68,62 untuk kandidat berikutnya. Kategori WordPress Indoor Media cocok. Gunakan UUID production `45f28ee5-8ea1-5ef8-a325-212f321d15c1`, slug `pascal-23`, alias `paskal-23`. Chelsea di Surabaya pada Juni 2025 memakai foto pesta taman. Rental LED Event 1 memperlihatkan pertemuan di aula. Chelsea memakai UUID staging sendiri `f57996da-96fc-5b0c-8c22-71272701f84a`.
- Baca [keputusan per WP](editorial.json) dan [peta bahasa](language-plan.json). Field date editorial pada kandidat konsolidasi merujuk ke tanggal sumber. Tanggal artikel tujuan dapat dilihat dalam snapshot dan workbook.

## Inventaris URL

| Kelompok | 301 ke 200 | Langsung 200 | 404 |
|---|---:|---:|---:|
| 426 sebelum | 380 | 2 | 44 |
| [426 sesudah](simulation-redirects.json) | 424 | 2 | 0 |
| 202 sebelum | 75 | 74 | 53 |
| [202 sesudah](simulation-legacy.json) | 122 | 74 | 6 |

[Review 97](review-97.json) mendokumentasikan 91 pemulihan dan enam 404. WP 363 adalah Home terbit, dengan show_on_front=page dan page_on_front=363 pada backup. Arahkan langsung ke /en/ sesuai canonical bawaan runtime. Tidak ada redirect massal ke homepage.

- Semua 12 kategori News memiliki tujuan. Dari 17 tag, 12 membuka koleksi, 4 membuka satu artikel yang relevan dan tag c tetap 404. Tautan multiartikel memilih anggota menurut UUID hasil rekonsiliasi pada halaman News yang sama. WP 55077 dikeluarkan dari kategori yang keliru. WP 55149 diwakili 55092. Relasi arsip adalah potret historis dan tidak mengklasifikasikan artikel baru secara otomatis.
- Sembilan kategori proyek dan galeri membuka filter yang cocok pada daftar Portfolio. Sembilan dari sebelas URL galeri diarahkan, termasuk indeks. Album 184 berisi foto generik dan tidak dipaksakan ke proyek lain. URL filter memakai canonical daftar utama dan tidak ditambahkan sebagai halaman sitemap. Uji browser mencocokkan slug hasil dengan anggota koleksi.
- [Keputusan 426](redirect-review.json) memiliki penanda failedInitially untuk 42 kegagalan audit awal. [Keputusan 202](legacy-202.json) mencakup 145 URL media dan lampiran utama. Masing-masing GET dan HEAD diuji tanpa mengikuti redirect otomatis, lalu tujuan 301 diminta langsung. Seluruh target memberi 200. Enam URL 404 tidak diberi aturan 301 atau 410.

## Media dan pemeriksaan lokal

- [ZIP CMS](media/cms-media.zip) berisi 108 file dengan nama SHA-256 path. [Manifest CMS](media/manifest.json) memisahkan hash nama storage dari hash byte isi. Semua 105 file sebelumnya tetap identik. Tiga tambahan untuk WP 2187, 55018 dan 55338 tercantum pada media.deltaFromPrevious di [laporan](validation.json). Ada 79 file untuk konten dan 91 target media lama dengan 62 file beririsan. Sebanyak 19 cadangan berizin tidak dikemas.
- [ZIP legacy](legacy/legacy-media.zip) identik dengan versi sebelumnya, berisi 104 media statis dan .htaccess. [Manifest legacy](legacy/manifest.json) memuat 203 sumber dan 96 pemetaan media. [170 URL aktif](legacy/active-170.json) tetap memiliki checksum asli. Tidak ada duplikasi isi dalam 212 file kedua paket. JPEG SMPTE opsional di luar ZIP tetap mengikuti kredit Cerevisae dan CC BY-SA 4.0 pada verifiedRights.
- Pengguna telah memeriksa 7+105 file. Salinan lokal lama tidak tersedia saat pengujian ini. Folder dan arsip backup WordPress 14 Desember masing-masing diperiksa terhadap 74.022 file. Tidak ada ukuran yang cocok dengan tujuh record. Salinan dari hosting tidak diambil dalam simulasi ini. Ketujuh record tidak diubah atau diganti file baru. Salinan gabungan 7+108 belum diperiksa secara fisik.
- Verifikasi checksum dari saluran tepercaya terhadap file mentah. Simpan paket utuh tanpa file tambahan dan tanpa konversi akhir baris. Ekstrak kedua ZIP ke folder kosong terpisah di luar webroot. Contoh dari akar repository, dengan path lokal contoh. Baris kedua memerlukan salinan gabungan lengkap.

```powershell
node outputs/cms-final-20261218/verify-local.mjs public - D:/review/legacy D:/review/cms
node outputs/cms-final-20261218/verify-local.mjs D:/review/static D:/review/combined D:/review/legacy D:/review/cms
```

Status HOLD untuk storage privat pada baris pertama memang diharapkan. Pemeriksa bersifat baca-saja. Verifikasi lokal hanya berlaku untuk salinan yang disediakan.

## Runbook cPanel setelah persetujuan

1. Pastikan Qwords menyatakan migrasi selesai dan operator mengizinkan akses. Di [cPanel Domains](https://docs.cpanel.net/cpanel/domains/domains/) cocokkan akun dan domain utama, alias, subdomain, document root aktual, aplikasi anak dan aturan yang diwariskan. Catat lokasi fisik runtime privat, penyimpanan dan cadangan di luar seluruh document root. Jangan mengasumsikan path panel lama atau nama folder tertentu. Pastikan lokasi relatif runtime privat cocok dengan entry point build. Hentikan bila konfigurasi berbeda.
2. Verifikasi nama database lengkap beserta prefiks, pemilik, hak akses dan penyimpanan yang benar. Bekukan penulisan CMS baru dan pekerjaan otomatis terkait. Ambil backup terbaru database dan storage privat serta konfigurasi server. Uji pemulihannya pada replika terpisah. Pertahankan WordPress dan situs anak aktif tanpa perubahan.
3. Gunakan [phpMyAdmin dari cPanel](https://docs.cpanel.net/cpanel/databases/phpmyadmin/) dalam sesi HTTPS terautentikasi. Tidak dibutuhkan endpoint importer, SSH atau PHP CLI di hosting. Pilih persis **visitiga_webcms_prod**. Jika prefiks atau nama berbeda, berhenti dan validasi ulang paket. Pastikan MariaDB mendukung blok anonim dan DELIMITER. Periksa batas upload, packet, waktu, penguncian, visibilitas trigger, SELECT, INSERT terbatas pada media, News, Portfolio dan alias serta UPDATE News dan Portfolio. Tidak dibutuhkan DDL.
4. Impor [01-preflight.sql](01-preflight.sql) utuh. Pastikan schema_ok=1, versi 1,2,3 dengan applied_at sesuai, FK aktif, 7 metadata publik dan data_state=BASELINE. Bandingkan fingerprint setiap tabel. Jika APPLIED, langsung verifikasi akhir alih-alih menulis ulang. Jika STOP_DRIFT atau muncul error, batalkan. Jangan menjalankan ulang migration maupun seed.
5. Setelah izin penempatan media, siapkan 108 file dalam media_path privat, terpisah dari private_media_path dokumen. Jika file sudah ada, gunakan kembali hanya bila ukuran dan hash identik. Gunakan pembuatan eksklusif untuk nama baru. Tolak konflik, symlink dan overwrite. Jangan mengekstrak ZIP langsung di atas storage existing. Cocokkan salinan balik 115 file dengan perintah kedua di atas, atau verifikasi setara dari sisi penyimpanan. Periksa juga 54 sampul statis. SQL tidak membuktikan isi disk. Jangan lanjut jika verifikasi gabungan gagal atau belum tersedia.
6. Ulangi preflight sesaat sebelum eksekusi. Dengan persetujuan impor, gunakan Import pada database yang sama untuk [02-delta-production.sql](02-delta-production.sql). Format SQL, UTF-8, kompatibilitas NONE, nol baris dilewati, partial import nonaktif, FK checks aktif, jangan lanjut setelah error. Pertahankan DELIMITER dan seluruh blok. Satu query sukses diharapkan.
7. Di sesi baru jalankan [03-verify.sql](03-verify.sql) utuh. Harus schema_ok=1, data_state=APPLIED, final_ok=1, 64 News, 50 Portfolio, 10 relasi, 115 metadata media publik dan 6+12 alias. Cocokkan semua hash, schema_versions, tiga featured homepage, akun, data operasional, konfigurasi dan translationEnabled=false. Ekspor ulang CMS serta cocokkan dengan snapshot. Dokumentasikan hasil sebelum meminta persetujuan rilis.

### Pengaman dan pemulihan

- Ada 237 operasi berpengaman dalam satu transaksi MariaDB. Sebanyak 108 INSERT media, 59 INSERT News, 1 INSERT Portfolio, 51 UPDATE terpilih dan 18 INSERT alias. Penguncian dan fingerprint meliputi 16 tabel, dengan batas media publik dan pemeriksaan schema_versions terpisah. Tidak ada DDL, penghapusan atau penonaktifan FK dalam delta.
- Baseline `8045187abf4f67f4b213de9919c627d489bbf3e8cc48f1050e37cf572729206d`.
- Hasil akhir `14214402db0e0eb2b08ab4a814aa24828e6e366f37faa0a573c5f7bbd486eadf`.
- Error, warning atau postcondition yang gagal memicu rollback. Jika koneksi terputus atau UI ambigu, jangan langsung mengulang. Buka sesi baru lalu jalankan verifikasi baca-saja. BASELINE berarti belum diterapkan, APPLIED berarti selesai. Jika berbeda, hentikan penulisan. Replay pada fingerprint hasil akhir tidak menulis ulang. File yang sudah disiapkan berada di luar transaksi dan harus dipertahankan untuk investigasi.
- Setelah commit, pulihkan cadangan ke replika terpisah untuk merancang koreksi per UUID tanpa kehilangan data baru. Jangan menimpa database aktif. Bila rilis kelak gagal, kembalikan trafik sesuai rencana operator yang sudah disetujui.

## Rilis setelah verifikasi production dan persetujuan terpisah

1. Pastikan hasil ekspor pascaimpor sesuai snapshot, tidak ada perubahan tak terduga, translationEnabled=false dan situs lama tetap dapat dipulihkan. Siapkan build baru di pohon bersih dengan komponen filter dan src/lib/wordpressNewsArchives.json dari revisi ini. Uji 28 filter, termasuk slug semua anggota, sebelum aktivasi aturan. Jangan menyalin atau menimpa instalasi WordPress aktif. Jangan membuat ZIP deployment sebelum verifikasi impor production.
2. Ikuti [contoh konfigurasi privat](../../docs/qwords-production.config.example.php). Muat **redirect-approved.json** sebagai wordpress-redirects.json privat untuk migration_routes, cocokkan dengan aturan lain yang sudah ada dan tolak konflik. [Inventaris 426](../../docs/wordpress-redirects.json) adalah bahan audit, termasuk dua URL yang kini langsung 200. Jangan mengaktifkan mapping lama secara bersamaan.
3. Di pohon bersih, pasang hanya subtree wp-content/uploads dari ekstrak legacy beserta .htaccess tersembunyi. Gunakan aturan versi 18 Desember walaupun ZIP legacy tidak berubah. Masukkan seluruh legacy/root-rules.conf satu kali di .htaccess induk tepat sebelum komentar `# Only built media/assets`, setelah proteksi awal dan sebelum dispatcher. Jangan menimpa .htaccess induk. Pastikan host menghormati mod_rewrite, END, QSD, default-handler, header nosniff, AllowOverride serta larangan indeks dan eksekusi. Jadikan pohon statis hanya-baca bagi proses aplikasi. Jika salah satu proteksi gagal, batalkan rilis.
4. Ulangi GET dan HEAD pada kedua inventaris, seluruh media, pengujian executable inert, POST dan listing di kandidat terisolasi. Bandingkan API, 154 URL sitemap, canonical, hreflang, fallback noindex, robots dan tampilan desktop serta mobile. Jangan aktifkan jika URL yang dilindungi berubah, ada loop, respons 5xx atau checksum tidak cocok. Simpan konfigurasi lama dan rencana pengembalian trafik. Jika cutover yang disetujui kelak gagal, alihkan kembali ke situs lama menurut rencana operator dan pertahankan seluruh data untuk investigasi.
5. Konfirmasi hasil dengan pemilik, termasuk enam pengecualian 404 dan waktu pergantian. Biarkan DNS, SSL, PHP dan WordPress apa adanya sampai pemeriksaan yang diizinkan. Jangan memublikasikan SQL, ZIP, laporan, snapshot, kredensial atau importer di webroot.

## Cakupan pengujian dan perubahan

Lihat [laporan 23 kelompok pengujian](validation.json) dan [hasil Chromium](browser-checks.json). Uji browser memakai build dan API snapshot lokal. Apache, runtime PHP, MariaDB dan phpMyAdmin diuji terpisah melalui loopback. Pengujian pertama phpMyAdmin terkena timeout sebelum impor. Saat diulang, muncul diagnostik SQL debug meski kedua impor sukses. Verifikasi database menunjukkan apply dan replay identik. Fault sengaja menghasilkan #1644 dan semua tabel kembali ke baseline. Suite bawaan melewati satu uji MariaDB. Skenario CRUD HTTP dijalankan terpisah pada fixture schema 003 tanpa mengulang migration.

Basis kerja Git f217119. Paket 17 Desember tetap utuh. Perubahan di luar paket ada pada docs/wordpress-redirects.json (44 baris mapping), src/pages/NewsPage.tsx, src/lib/wordpressNewsArchives.json, src/components/PortfolioSection.tsx, src/test/news-archives.test.tsx dan src/test/portfolio-pages.test.tsx. Daftar seluruh berkas paket selain daftar hash itu sendiri tercantum dalam SHA256SUMS.txt. Tidak ada modifikasi importer, runtime PHP, migration atau konfigurasi hosting.
