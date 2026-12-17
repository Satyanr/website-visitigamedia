# Rekonsiliasi Visitiga Media · 17 Desember 2026

**NO-GO untuk import production dan cutover.** Paket ini hanya untuk review privat. Simulasi lokal selesai. Pemeriksaan hosting ditunda hingga 18 Desember 2026 pukul 13.00 WIB dan tetap memerlukan persetujuan. Jangan unggah direktori ini ke webroot. Tidak ada ZIP deployment, kredensial, seed, migration atau endpoint importer di paket.

**Paket pengganti lengkap.** Jangan menumpuk delta ini dengan delta sebelumnya. Berkas SQL berlaku untuk baseline schema 003 di bawah. Jika delta lama telah dijalankan atau data berubah, hentikan dan rekonsiliasi ulang. Izin media WordPress dikonfirmasi pengguna pada 17 Desember. Izin tersebut tidak mencakup penerbitan ulang naskah pihak ketiga atau sematan eksternal.

## Keputusan editorial

[Workbook](Keputusan-CMS.xlsx) · [Keputusan per WP](editorial.json) · [Snapshot hasil lokal](snapshot.json) · [Bahasa](language-plan.json) · [Hasil tes](validation.json)

| Sumber | Hasil dalam delta |
|---|---|
| 5 News production | Kelima UUID, judul, sampul, slug, tanggal terbit dan created_at tetap. Dua artikel utuh, tiga mendapat tambahan editorial berbahasa Indonesia. |
| 56 kandidat | 40 INSERT, 39 dengan sampul. WP 2282 tanpa sampul. Enam belas ditahan. |
| 8 konflik | Tiga MERGE, lima HOLD. Tidak ada INSERT bersyarat yang lolos izin. |
| 49 Portfolio | 47 MERGE, 2 HOLD, 0 INSERT. UUID, slug, created_at, foto, judul dan terjemahan EN lama tetap. |
| Alias | 3 News dan 11 Portfolio dari slug staging ke UUID lama. Tidak ada pengambilalihan slug aktif. |
| Relasi dan media | 10 slot layanan, tiga featured homepage dan tujuh metadata media publik tetap. Tambahan 105 entri site_media membawa total publik menjadi 112. |

**Hasil simulasi ialah 45 News dan 49 Portfolio.** Dari 64 News staging, 40 baru, tiga digabung, 21 ditahan. Batas 63 tidak dipaksakan. Perubahan teks perlu dibaca di workbook dan snapshot sebelum eksekusi. Konten lokal ini bersumber dari ekspor 16 Desember 20.12 WIB, SHA-256 `03d13b749b6157bb1f2c18300355c741b2e7eb5415cfba71adcfe07b9fd8819f`. Status ekspor terbaru belum dikonfirmasi. Data lama berasal dari ekstrak publik backup 17 Desember 13.51, SHA-256 dump menurut [audit awal](../../docs/CMS_RECONCILIATION_20261217.md) `4e0e529a22ed310de7c7ac10dd9bdc132898f85396f21b9138caab2ad0699281`. Backup mendahului 003. Replika dibentuk dari salinan struktur lokal yang sudah memiliki 003 dan isi backup terpilih, tanpa mengulang migration. Data admin dan inquiry untuk uji bersifat sintetis.

### News

- **MERGE 55529, 55527, 55505.** Tambahan orisinal merangkum contoh navigasi hotel, pengaturan waktu iklan dan pemilihan layar menurut lokasi. Teks lama dipertahankan. Tab Konflik memuat tambahan persis. Metadata bahasa sumber ditetapkan ID.
- **WP 55149 dan 55092.** Teks masing-masing 1.131 dan 2.947 karakter setelah normalisasi. Hanya satu urutan lima kata yang sama dari 137 dan 378 urutan unik. Naskah berbeda, tetapi tujuan pencarian dan simpulan sangat mirip. Pilih 55092 karena memiliki contoh ruang publik, IoT dan lingkungan yang lebih lengkap. Tahan 55149 dan usulkan satu 301 dari masing-masing URL lama ke 55092.
- **WP 55179, 24 Februari 2025 UTC.** [WARC, 29 Januari 2025](https://www.warc.com/en/article/the-big-picture%3A-digital-ooh-2025-dbe50f0191c84a4c81232f6747d82d14) mendukung proyeksi global. Angka AS 53,8% berlaku untuk belanja kategori media dan penerbitan. Perbandingan China lebih dari tiga kali lipat mengacu pada media statis di China. Draf menggeneralisasi kedua angka. Tahan hingga koreksi dan izin selesai.
- **WP 2355, 7 Oktober 2021 UTC.** [Republika, 4 Oktober 2021](https://ekonomi.republika.co.id/berita/r0gh3f349/weave-luncurkan-layanan-konektivitas-terintegrasi) mendukung peluncuran Weave Connect. Detail pemasangan LED dan hak naskah belum terverifikasi. Tahan bersama 55077 yang memakai isi sama dengan judul Smart City.
- **HOLD lain.** WP 2244 memiliki iframe, 2184 membahas LG SoC dengan judul DOOH, 55138 memerlukan bukti klaim 30%. WP 55052, 55046, 55027, 55018, 55011, 55003, 2213, 2209, 2206, 2202, 2200, 2196, 2187 dan 2169 memuat sumber pihak ketiga yang belum jelas izin penerbitan ulangnya. Pencantuman sumber saja belum membuktikan izin. Penyaringan ini konservatif. Tinjau kepemilikan naskah perusahaan lainnya sebelum rilis.
- **Bahasa.** Sepuluh kandidat EN diuji dengan content_en.source_language=en melalui validator dan detail_languages. WP 2219 dan 2216 masuk delta. Delapan kandidat EN lainnya tetap HOLD. Rencana bahasa disimpan untuk penerbitan selanjutnya. Paragraf ID yang mengulang bagian EN pada 2219 dikeluarkan. Tidak ada terjemahan otomatis. Fallback tetap noindex, follow. Konfigurasi tidak diubah. Periksa translationEnabled=false dan kunci terjemahan kosong saat akses diizinkan.
- **Media di dalam teks.** WP 2282 tetap layak setelah video terlalu besar dan pengantarnya dikeluarkan. Video WP 2323 disertakan. Dua foto WP 55505 ditambahkan pada isi yang diformat HTML. Video kalibrasi 2282 tetap tersedia langsung lewat URL lamanya. Empat gambar eksternal WP 2196, 2200 dan 2202 tetap ditahan. Tautan teks sumber tidak digunakan sebagai hotlink gambar.

### Portfolio

Sebanyak 36 proyek cocok melalui slug dan foto, 11 lainnya melalui ID WP, crosswalk, alias dan foto. Gunakan ringkasan manual dari rincian proyek untuk menghindari pengulangan caption, label kosong dan referensi file yang belum tersedia. Informasi teknis di staging tidak disalin mentah. Foto lama dipertahankan berdasarkan kesamaan visual dan identitas proyek, tanpa menganggap checksum hasil konversi sama. Enam deskripsi production yang sudah informatif tetap ada. Overview lama diberi tambahan bila sesuai. Klien nyata dan bulan hanya digunakan jika tersedia. Nama hotel WP 55429 dan kota WP 55320 tidak dimasukkan karena data sumber ambigu. Enam foto ditambahkan ke overview ID proyek 55450, 55443 dan 55419. Periksa tab Field proyek.

**Paskal/Pascal 23 (54727) dan Chelsea (55338) HOLD.** Tidak ada alias atau perubahan pada Pascal 23 maupun Rental LED Event 1. Chelsea tidak dipetakan ke Rental. Seluruh perubahan memakai UUID production. Tanda waktu updated_at 50 revisi dibekukan pada 17 Desember 2026 pukul 12.45 UTC sebagai penanda versi paket yang deterministik. Waktu tersebut bukan waktu eksekusi hosting.

## Media dan redirect

Tidak ada News yang hanya tertahan karena izin media. Sebanyak 21 naskah masih HOLD. File yang dipertahankan untuk URL lama dapat diakses publik meski artikelnya ditahan.

- [Manifest CMS](media/manifest.json) mencatat 127 dari 127 izin CONFIRMED, checksum asli dan hasil ETL, MIME, ukuran dan tujuan. Dari 105 file untuk storage privat (35.418.773 byte), 52 dipakai News dan 6 oleh Portfolio. Sebanyak 91 menjadi target URL lama, termasuk 44 yang juga dipakai konten. Hanya 47 khusus untuk redirect. Sisa 22 adalah cadangan yang tidak dikemas. Nama storage adalah SHA-256 dari path logis, terpisah dari SHA-256 isi file. Jangan mengganti nama.
- [Manifest legacy](legacy/manifest.json) mencatat 203 sumber arsip, 104 file statis (52.184.167 byte) dan 96 pemetaan dari path unggahan. Berkas duplikat memakai satu tujuan. Tidak ada checksum isi berulang di antara 209 file kedua paket. Sumber gambar yang dikonversi ETL dapat berbeda dari turunannya. [170 path yang pernah aktif](legacy/active-170.json) dipertahankan dengan byte asli, 77 langsung dan 93 lewat satu 301. Daftar ini beririsan dengan dua inventaris di bawah.
- [Paket CMS](media/cms-media.zip) hanya berisi 105 nama hash. [Paket legacy](legacy/legacy-media.zip) berisi 104 file dan satu .htaccess. [Salinan kebijakan](legacy/uploads-htaccess.txt) dan [aturan induk](legacy/root-rules.conf) wajib digunakan bersama. Tidak ada aplikasi WordPress di dalam arsip. Gambar opsional SMPTE oleh Cerevisae tetap di luar kedua ZIP dan SQL. Lihat verifiedRights untuk atribusi dan lisensi CC BY-SA 4.0.
- Simulasi memakai GET dan HEAD tanpa mengikuti redirect otomatis. Setiap 301 harus memiliki Location tepat dan respons tujuan 200 dalam satu langkah. Status 404 sementara mencegah penerbitan konten tertahan atau pengalihan tanpa padanan. Belum ada persetujuan menghapus permanen dengan 410.

| Inventaris | 301 ke 200 | 200 langsung | 404 sementara |
|---|---:|---:|---:|
| 426 sebelum paket ini | 206 | 0 | 220 |
| [426 setelah perbaikan](simulation-redirects.json) | 380 | 2 | 44 |
| [202 tambahan](simulation-legacy.json) | 75 | 74 | 53 |

[Review per URL](redirect-review.json) memakai before untuk status paket sebelumnya. Penanda failed mengacu pada 42 kegagalan audit awal, dengan 28 terselesaikan dan 14 tersisa. Seluruh 176 kegagalan media pada simulasi sebelumnya kini 301 ke 200. Dua URL yang sebelumnya diarahkan sekarang menyajikan file asli. Sisa 44 berasal dari dua URL masing-masing untuk 20 News dan dua proyek HOLD. WP 55149 memiliki padanan 55092.

[202 URL tambahan](legacy-202.json) mencakup 145 prioritas utama, yaitu 74 file langsung, dua file ke salinan identik dan 69 lampiran ke asetnya. Empat URL halaman lama juga memiliki tujuan. Untuk 38 taksonomi dan 15 URL lain belum ada padanan setara. Minta persetujuan eksplisit untuk 97 respons 404 sementara atau sediakan konten setara dan uji ulang sebelum cutover. Tidak ada pengalihan massal ke beranda.

## Runbook DirectAdmin dan phpMyAdmin

Jalankan hanya setelah persetujuan khusus production. Tidak diperlukan PHP CLI atau SSH di hosting. Alur menggunakan phpMyAdmin terautentikasi. Importer CLI lama tetap tersedia untuk alurnya sendiri. Jangan mencampurkan kedua metode.

1. Pastikan sumber terbaru disahkan, operator berwenang, waktu pemeriksaan telah tiba, dan situs yang dipilih benar. Bekukan seluruh penulisan CMS dan maintenance selama proses. Ambil backup database terbaru dan salinan storage privat. Uji pemulihan pada replika terisolasi. Jangan memakai backup lama untuk menimpa database.
2. Pastikan [SHA256SUMS.txt](SHA256SUMS.txt) berasal dari saluran tepercaya. Simpan paket tanpa menambah file. Ekstrak ZIP ke dua direktori kosong terpisah di luar webroot. Jalankan pemeriksa dari akar repo, dengan urutan argumen pohon statis, salinan gabungan media_path, ekstrak legacy dan ekstrak CMS. Gunakan tanda minus pada argumen kedua hanya untuk simulasi tanpa storage lama.

```powershell
node outputs/cms-final-20261217/verify-local.mjs public - D:/review/legacy D:/review/cms
node outputs/cms-final-20261217/verify-local.mjs D:/review/static D:/review/combined D:/review/legacy D:/review/cms
```

   Gabungkan secara non-destruktif di salinan terisolasi. Gunakan file existing jika hash dan ukurannya identik. Jika berbeda, symlink, kurang atau ada file tambahan di ekstrak, berhenti. Setelah persetujuan operator, tempatkan hanya 105 nama hash yang diperlukan dalam media_path di luar webroot dengan pembuatan eksklusif tanpa overwrite. Jangan gunakan private_media_path dokumen. Pastikan 7 file lama dan 105 file baru dapat dibaca melalui salinan balik terverifikasi sebelum SQL. SQL tidak membaca disk. Jangan lanjut jika verifikasi storage masih HOLD.

3. Di DirectAdmin buka pengelolaan database lalu phpMyAdmin melalui HTTPS yang tervalidasi. Gunakan sesi baru dengan akses minimum. Pilih persis **visitiga_webcms_prod**. Periksa MariaDB, dukungan blok anonim dan DELIMITER pada replika setara. Simulasi menggunakan MariaDB 10.11.19 dan phpMyAdmin 5.2.3. Periksa kapasitas upload, max_allowed_packet, waktu proses, akses SELECT, penguncian, visibilitas trigger, UPDATE terbatas pada news dan portfolios serta INSERT hanya news, site_media dan kedua tabel alias. Tidak diperlukan DDL.
4. Jalankan [01-preflight.sql](01-preflight.sql) secara utuh melalui Import format SQL. Hanya SELECT. Harus schema_ok=1, FK aktif, schema 1,2,3, dan data_state=BASELINE. Bandingkan applied_at dengan arsip operator dan simpan hasil privat. Jika APPLIED, langsung lakukan langkah 6. Jika STOP_DRIFT atau metadata meragukan, berhenti. Jangan mengedit hash untuk melewati pengaman.
5. Setelah persetujuan eksekusi, pilih Import pada database yang sama. Gunakan [02-delta-production.sql](02-delta-production.sql) utuh, format SQL, UTF-8, kompatibilitas NONE, jumlah baris yang dilewati 0, **partial import nonaktif** dan **foreign key checks aktif**. Jangan gunakan mode lanjut setelah error. Pertahankan DELIMITER dalam file dan jangan membagi blok atau menyalin perintah satu per satu. Jalankan sekali. Harapkan sukses **1 query**. Tidak ada SELECT hasil di dalam blok untuk menghindari result set yang tertinggal di phpMyAdmin.
6. Di sesi baru jalankan [03-verify.sql](03-verify.sql). Wajib schema_ok=1, data_state=APPLIED, final_ok=1, 45 News, 49 Portfolio, 112 file publik, 10 relasi layanan, 3 alias News dan 11 alias Portfolio. Bandingkan seluruh checksum akhir, waktu schema_versions, tiga pilihan homepage, data operasional dan konfigurasi. Pastikan tidak ada draft tanpa izin, media rusak atau perubahan admin. Ekspor ulang CMS setelah verifikasi. Uji ulang API, detail, bahasa, sitemap dan URL lama pada kandidat rilis. Tunggu keputusan cutover tersendiri.

### Pengaman dan pemulihan

- Delta adalah satu blok MariaDB BEGIN NOT ATOMIC dengan START TRANSACTION eksplisit, pemeriksaan target, autocommit, isolasi, engine, struktur alias, FK, versi, trigger yang terlihat, penguncian baris, fingerprint awal dan akhir. Ada 105 INSERT site_media, 40 INSERT News, 50 UPDATE terpilih dan 14 INSERT alias. Tanpa DDL atau operasi penghapusan. Fingerprint mencakup semua kolom data CMS dari 16 tabel termasuk app_locks, media publik, alias dan relasi. Schema_versions diperiksa terpisah. Data akun, log, sesi dan isi privat berada di luar delta. Uji lokal membandingkan 19 tabel tidak tersentuh dan tujuh baris site_media lama. Data operasional hosting tidak dibaca.
- Hash awal `8045187abf4f67f4b213de9919c627d489bbf3e8cc48f1050e37cf572729206d`. Hash akhir `736475f744044d0090cafd27cb5b9052582b79d1e597ee2fafc2a1153cc462f9`. Replay pada keadaan akhir tidak menulis ulang. Perbedaan serialisasi JSON, versi server, tabel atau perubahan isi dapat menahan proses. Bangun ulang dari baseline yang telah direview bila berbeda.
- Jika SQL gagal, handler melakukan rollback dan meneruskan error. Jika browser terputus atau UI menampilkan kesalahan, jangan langsung mengulangi. Buka sesi baca-saja baru dan jalankan langkah 6. BASELINE berarti belum diterapkan. APPLIED berarti sudah selesai. Kondisi lain berarti hentikan penulisan dan selidiki pada replika. Jangan berasumsi hasil dari pesan UI saja.
- Setelah commit, pulihkan backup ke lingkungan terpisah dan susun koreksi per UUID yang mempertahankan data baru. Jangan menjalankan rollback destruktif, recovery seed, migration ulang atau menimpa hosting. Biarkan WordPress tetap beroperasi.

## Rilis setelah verifikasi production dan persetujuan terpisah

1. Pastikan hasil ekspor pascaimpor sesuai snapshot, tidak ada perubahan tak terduga, translationEnabled=false dan situs lama tetap dapat dipulihkan. Siapkan build baru di pohon bersih. Jangan menyalin atau menimpa instalasi WordPress aktif. Jangan membuat ZIP deployment sebelum verifikasi impor production.
2. Ikuti [contoh konfigurasi privat](../../docs/qwords-production.config.example.php). Muat **redirect-approved.json** sebagai wordpress-redirects.json privat untuk migration_routes, cocokkan dengan aturan lain yang sudah ada dan tolak konflik. [Inventaris 426](../../docs/wordpress-redirects.json) mencakup kandidat HOLD dan bukan konfigurasi aktif. Jangan mengaktifkan mapping lama secara bersamaan.
3. Di pohon bersih, pasang hanya subtree wp-content/uploads dari ekstrak legacy beserta .htaccess tersembunyi. Masukkan seluruh legacy/root-rules.conf satu kali di .htaccess induk tepat sebelum komentar `# Only built media/assets`, setelah proteksi awal dan sebelum dispatcher. Jangan menimpa .htaccess induk. Pastikan host menghormati mod_rewrite, END, QSD, default-handler, header nosniff, AllowOverride serta larangan indeks dan eksekusi. Jadikan pohon statis hanya-baca bagi proses aplikasi. Jika salah satu proteksi gagal, batalkan rilis.
4. Ulangi GET dan HEAD pada kedua inventaris, seluruh media, pengujian executable inert, POST dan listing di kandidat terisolasi. Bandingkan API, 134 URL sitemap, canonical, hreflang, fallback noindex, robots dan tampilan desktop serta mobile. Jangan aktifkan jika URL yang dilindungi berubah, ada loop, respons 5xx atau checksum tidak cocok. Simpan konfigurasi lama dan rencana pengembalian trafik. Jika cutover yang disetujui kelak gagal, alihkan kembali ke situs lama menurut rencana operator dan pertahankan seluruh data untuk investigasi.
5. Konfirmasi hasil dengan pemilik, termasuk keputusan 404 dan waktu pergantian. Biarkan DNS, SSL, PHP dan WordPress apa adanya sampai pemeriksaan yang diizinkan. Jangan memublikasikan SQL, ZIP, laporan, snapshot, kredensial atau importer di webroot.

## Hasil simulasi lokal

[Laporan terstruktur](validation.json) dan [pemeriksaan Chromium](browser-checks.json) mencatat hasil akhir. Browser menggunakan build lokal dan API dari snapshot yang dicegat lokal. Apache dan runtime PHP diuji terpisah dengan MariaDB. Pemeriksaan hreflang mencakup regresi runtime. Tidak ada pengujian hosting. Video diperiksa melalui struktur MP4, MIME, ukuran, hash dan penyajian HTTP, tanpa penilaian seluruh frame atau audio.

Formulir phpMyAdmin mengembalikan satu query sukses untuk apply dan replay. Pesan diagnostik pengambilan SQL debug juga muncul. Pemeriksaan state database setelah impor menjadi acuan, termasuk saat fault sengaja menghasilkan #1644 dan mengembalikan baseline utuh. Tes awal Apache menemukan pemblokiran path numerik yang diperlukan. Setelah penyesuaian dan pengujian ulang, 21 path berisiko tetap ditolak melalui GET dan HEAD, demikian juga POST ke file sah. Uji HTTP MariaDB yang dilewati di suite standar dijalankan terpisah pada fixture schema 003 tanpa mengulang migration.

## Perubahan lokal

Dibandingkan paket sebelumnya, tiga SQL, snapshot, editorial, workbook, kedua daftar keputusan URL, aturan terpilih, simulasi 426, bukti browser, manifest CMS, pemeriksa lokal, laporan validasi, runbook dan checksum diperbarui. Ditambahkan ZIP CMS, direktori legacy beserta manifest, aturan, daftar aktif, checksum dan ZIP, serta simulasi 202. Di luar folder paket hanya enam target media di docs/wordpress-redirects.json yang disesuaikan dalam tahap ini. Perubahan terdahulu tetap ada. Tidak ada perubahan kode aplikasi, importer atau migration. Fixture dan log pengujian lokal tidak termasuk paket.
