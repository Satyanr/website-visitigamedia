# Review konflik konten CMS · 17 Desember 2026

**NO-GO untuk import production dan rilis.** [Workbook keputusan](../outputs/cms-review-20261217/Review-CMS.xlsx) melanjutkan [rekonsiliasi sebelumnya](CMS_RECONCILIATION_20261217.md). Isi kolom kuning per baris dan catat koreksi atau bukti izin. Pilihan kosong berarti belum diputuskan. Persetujuan editorial, akses hosting, import dan cutover merupakan keputusan terpisah.

## Dasar penilaian

Git awal bersih pada main, 05e5beb. Referensi kerja ialah `artifacts/qwords-content-export.json` tanggal 16 Desember 20.12 WIB. SHA-256 yang dihitung ulang adalah `03d13b749b6157bb1f2c18300355c741b2e7eb5415cfba71adcfe07b9fd8819f`. Kecocokan dengan snapshot staging lama sudah dicatat, status terbaru dan persetujuan pemilik masih terbuka. Pembanding ialah ekstrak konten lokal dari `visitiga_webcms_prod (1).sql` tanggal 17 Desember 13.51 sesuai header. Backup ini mendahului 003. Penerapan 003 dilaporkan kemudian. Jangan mengulang migration. Periksa keadaan aktual secara baca-saja setelah akses diizinkan.

Seluruh usulan mempertahankan lima News production, UUID lama yang terkonfirmasi, akun admin, pengaturan, data operasional, media lama, alias, schema 003 dan `translationEnabled=false`. Tidak ada penerapan keputusan pada sesi review ini.

## Delapan konflik News

| WP | Artikel staging | Usul | Dasar keputusan |
|---|---|---|---|
| 55529 | Digital Signage Bukan Sekedar Layar | MERGE | Hospitality dan pengalaman tamu juga menjadi inti versi production. Pertahankan ejaan “sekadar”, slug, UUID dan tanggal lama. Tinjau tambahan bahasa Indonesia. ID dan EN staging identik. |
| 55527 | Kenapa Iklan Digital Jauh Lebih Efektif untuk Komersial? | MERGE | Versi Brand Anda membahas manfaat videotron yang sama. Pilih contoh dan ajakan bertindak setelah review. |
| 55505 | LED Outdoor dan LED Indoor | MERGE | Tabel perbandingan melengkapi spesifikasi dan ulasan semi-outdoor. Verifikasi klaim serta dua foto inline sebelum digunakan. |
| 55179 | The future of digital out-of-home marketing · 2025 | INSERT | Isi sesuai topik DOOH. Verifikasi WARC, hak kutip dan bahasa EN. Pertahankan akhiran -2. |
| 55077 | Smart City | HOLD | Isi sama persis dengan Weave, termasuk rujukan media dalam isi. Cari naskah asli. Jangan alihkan otomatis ke Weave atau artikel kertas digital WP 55052. |
| 2355 | Perdana Peluncuran Provider Weave Connect | INSERT | Judul dan isi 2021 konsisten. Pilih satu salinan setelah konfirmasi hak dan tanggal. |
| 2244 | Ilusi 3D Anamorphic | HOLD | Iframe YouTube ditolak pemeriksaan src. Tinjau hak serta pilihan tautan biasa atau versi tanpa sematan. |
| 2184 | The future of digital out-of-home marketing · 2021 | HOLD | Isi membahas LG SoC. Minta judul serta sumber yang benar. Jaga pemisahan URL dari WP 55179. |

MERGE berarti menyusun revisi yang perlu persetujuan tersendiri. Salinan production tetap utuh sampai ada naskah final, riwayat versi dan uji pembaruan. Tab **Konflik** memasangkan judul, slug, tanggal UTC, bahasa, identitas dan media. **Isi konflik** menampilkan teks lengkap tanpa tag HTML dengan spasi dinormalisasi, dipotong tiap 400 karakter untuk dibaca berdampingan. **Kandidat** memuat semua 56 judul dan slug. Lima artikel tanpa sampul tetap demikian. WP 55011 berbagi paragraf promosi LED P3 dengan Weave, sementara pokok bahasannya berbeda.

Bahasa isi merupakan penilaian editorial. Sepuluh kandidat berbahasa Inggris dan dua artikel DOOH berjudul sama memakai rute ID pada snapshot staging. Isi artikel 2184 sebenarnya tentang LG SoC. Untuk kedua rekaman dengan blok ID/EN identik, WP 55529 dan proyek Letter Sign Kuta Mandalika, runtime menyimpulkan EN. Setujui bahasa sumber per artikel atau proyek, selaraskan konten dasar, blok bahasa, canonical dan sitemap di replika. Pertahankan terjemahan EN lama yang sah. Jangan menerbitkan salinan identik sebagai terjemahan.

## Portfolio dan relasi

Semua 49 UUID staging berbeda dari UUID lama. Pencocokan memadukan inventaris WordPress, [crosswalk ETL](wordpress-dummy-portfolio-crosswalk.json), alias dari `relationship-review.json`, kategori dan pemeriksaan foto. Setiap sampul staging dibandingkan dengan 49 foto lokal yang dirujuk production. RMSE RGB memakai ukuran 48 × 48 piksel dan skala 0–255. Nilai rendah menunjukkan kemiripan visual. Perbedaan encoding dapat mengubah checksum. Tinjauan visual dilakukan untuk 49 pasangan. Foto lokal belum membuktikan keadaan filesystem hosting saat ini.

| Kelompok | Jumlah | Rencana |
|---|---:|---|
| Slug sama | 36 | Semua foto terdekat mendukung padanan. Pertahankan masing-masing UUID. Bedakan dua Bank BPD DIY dan dua P3.9 Lombok Mandalika berdasarkan foto serta slug. |
| ETL | 11 | Semua ID WP, alias ETL, kategori dan foto cocok. Pertahankan slug production yang deskriptif, termasuk untuk 55267, 55405 dan 55443. |
| Paskal 23 | 1 | RMSE 6,5 dengan Pascal 23. Foto dan nama file LED-Videotron-Rental-Paskal-23-Bandung.jpeg mendukung proyek sama. Konfirmasi ejaan dan klasifikasi rental sebelum MERGE ke UUID lama. |
| Chelsea's Birthday Party | 1 | RMSE 111,29 terhadap Rental LED Event 1. Foto acara berbeda dan tidak ada bukti identitas. HOLD, tanpa pemetaan UUID. Pertahankan Rental. Pertimbangkan INSERT terpisah hanya jika proyek unik terbukti. |

Untuk 48 calon padanan, foto yang diusulkan adalah tetangga terdekat dengan RMSE di bawah 12. Tab **Portfolio** memisahkan pembanding dari UUID yang diusulkan. **Perubahan** memuat 448 beda field termasuk identitas dan timestamp yang dilindungi. **Detail panjang** melengkapi tiga nilai overview yang dipotong. Jangan mengosongkan kolom produksi dengan nilai kosong staging. Tinjau klien, bulan, kategori, spesifikasi, judul dan gambar. Selaraskan field yang disetujui pada konten dasar dan content_id agar teks lama tidak menutupi revisi. Lindungi enam terjemahan EN production. Tinjau seo_description WP 55320 dan 55304. Tidak ada selisih seo_title Portfolio pada snapshot.

Pertahankan slug aktif production. Untuk 11 ETL dan Paskal, usulkan alias **dari slug staging ke UUID production** hanya setelah pemeriksaan ulang slug dan alias terkini. Jangan memasang alias ETL terbalik yang mengambil slug aktif. Arahkan aturan WordPress langsung ke canonical akhir. Setelah substitusi UUID, semua 10 relasi layanan dan ketiga featured homepage menunjuk proyek dan posisi yang sama. **KEEP seluruh 13 posisi**, tanpa penulisan ulang homepage atau relasi.

## Redirect dan URL lama

Tab **Gagal 404** memuat 42 sumber beserta usul akhir. Hasil historis simulasi lokal dengan media ialah 384 berhasil dan 42 gagal dari 426 untuk GET serta HEAD. Pembacaan ulang log dan sitemap mendukung rincian berikut.

| Usul | URL | Syarat |
|---|---:|---|
| 301 langsung | 30 | 24 URL Portfolio dari 11 ETL dan Paskal, lalu enam URL untuk tiga News MERGE. Tujuan tersedia di sitemap simulasi. Setujui relevansi dan bahasa dahulu. |
| Tunggu terbit | 4 | Sepasang URL untuk setiap WP 55179 dan 2355. Uji canonical serta konten setelah pemilihan. |
| HOLD | 8 | Dua URL masing-masing untuk Chelsea, Smart City, Ilusi 3D dan LG SoC. Jangan alihkan ke halaman yang tidak setara. |

Tab **Tinjau 200** mengaudit 72 sumber Portfolio berbeda UUID dan 20 sumber dari sepuluh kandidat News berbahasa Inggris. Untuk setiap aturan, uji GET dan HEAD melalui satu 301 ke 200, tanpa loop, alias perantara, fallback noindex atau lompatan bahasa. Periksa canonical, hreflang, sitemap dan parameter yang diizinkan. Target usulan diperiksa terhadap daftar sumber redirect. Belum ada uji HTTP atas aturan baru.

Tab **URL lama** mengulas 202 sumber lain. Prioritas disusun tanpa data trafik.

- **P0** mencakup 76 file dengan HEAD 200 pada audit sebelumnya dan 69 query lampiran yang cocok dengan metadata WP. Status HTTP query masih terbuka. Sebanyak 26 file dan 31 query mengarah ke 33 hasil konversi ETL unik. Bandingkan visual, hak, format, ukuran dan kedua hash. Empat belas query memiliki perbedaan nama original dan scaled. Jangan menyamakan keduanya tanpa pemeriksaan. Jaga akses asli untuk 50 file tanpa padanan persis. Tahan 38 query lainnya sampai file dan maksud URL teridentifikasi.
- **P1** mencakup 38 taksonomi. Untuk 34 di antaranya tersedia ID anggota di ekstrak WP. Cocokkan himpunan artikel atau proyek dan backlink sebelum memilih koleksi pengganti. Empat kategori galeri belum punya bukti anggota dalam ekstrak.
- **P2** mencakup 19 URL. Empat query halaman memiliki calon tujuan langsung lewat aturan kontak, News, Portfolio dan layanan. Tinjau galeri, halaman uji, penulis dan ID lain satu per satu. Pertimbangkan 410 hanya bila penghentian permanen disetujui. Tidak ada pengalihan massal ke beranda.

## Estimasi setelah persetujuan

| Skenario kumulatif | News | Portfolio | Media baru unik | Total site_media termasuk 7 lama |
|---|---:|---:|---:|---:|
| Snapshot production | 5 | 49 | 0 | 7 |
| Seluruh 56 kandidat | 61 | 49 | 66 | 73 |
| Tambah WP 55179 dan 2355 | 63 | 49 | 68 | 75 |
| Tambah isi 48 Portfolio dengan semua referensi staging | 63 | 49 | 118 | 125 |
| Tambah 91 target media redirect terdahulu | 63 | 49 | 122 | 129 |
| Tambah 33 kandidat media P0 yang terlacak | 63 | 49 | 125 | 132 |

Hitungan memakai gabungan path unik. Skenario lama 56 kandidat ditambah media redirect saja tetap 99 baru atau 106 total. Jika 44 referensi sampul yang tidak diperlukan News dapat sepenuhnya memakai foto lama termasuk di isi, kebutuhan 58 artikel dan 48 proyek dapat turun dari 118 ke 74 sebelum redirect. Ini memerlukan persetujuan, validasi path serta penyesuaian khusus pembaruan Portfolio. Tidak ada penggantian otomatis. Media P0 mencakup foto Chelsea, sehingga keputusan akses file terpisah dari penerbitan proyek. Dua foto tambahan WP 55505 belum dihitung dalam 125. Aset statis, file asli yang belum terpetakan dan lima aset di luar ETL tidak masuk hitungan. Jumlah akhir bergantung pada pilihan dan izin.

**Media** mencatat 127 path, WP pengguna, ukuran, tipe manifest, checksum asli menurut ETL, hash file hasil dan hash path fisik. Seluruh hak penggunaan masih perlu bukti. **Di luar ETL** memuat empat gambar eksternal dan satu video melebihi batas. Jangan mengambil aset eksternal tanpa izin. Periksa SHA-256 konten, MIME, ukuran dan tujuan privat `media_path/SHA256(path)`. Pakai kembali file identik yang valid. Hentikan bila ada symlink, hash berbeda, metadata tidak cocok atau kapasitas tidak cukup. Gunakan pembuatan eksklusif, tanpa overwrite. Kegagalan transaksi tidak membatalkan penempatan file. Inventaris ulang file sebelum mencoba lagi.

## Jalur import privat yang perlu disetujui

[content-sync.php](../server/qwords/tools/content-sync.php) memuat [private-cli.php](../server/qwords/tools/private-cli.php) yang mensyaratkan PHP CLI. **SSH opsional** bila operator hosting atau terminal privat dapat menjalankan PHP CLI. Kemampuan Qwords belum diperiksa. [Daftar paket](../scripts/package-qwords.mjs) tidak memasukkan content-sync.php. Pertahankan alat dan konfigurasi di luar webroot. Jangan membuat endpoint HTTP untuk importer.

1. Setelah izin terpisah, periksa backup terbaru, schema 003, InnoDB, FK, alias, versi data, kapasitas dan inventaris media. Uji pemulihan di lingkungan terpisah. Cocokkan kembali checksum ekspor dan daftar UUID dengan keputusan final.
2. Paket terdahulu hanya menawarkan 56 kandidat. Untuk pilihan baru, susun ulang daftar yang disetujui dan uji pada replika. Ikuti [runbook](CMS_SYNC_RUNBOOK.md) untuk dry-run baca-saja, hash rencana, penempatan eksklusif, dry-run ulang dan verifikasi. CLI saat ini hanya menangani INSERT dan media. MERGE, alias dan penetapan bahasa memerlukan jalur revisi tersendiri yang diuji dengan pemeriksaan versi serta rollback. Jangan memakai importer lama, seed atau patch ETL pengganti data.
3. **Tanpa PHP CLI hosting**, utamakan operator privat yang dapat menjalankannya. Jika sama sekali tidak tersedia, alternatif yang perlu dibangun dan diuji ialah membuat delta SQL terbatas di luar server dari replika dan pilihan yang disetujui. Gunakan phpMyAdmin terautentikasi hanya untuk delta INSERT yang sudah ditinjau. Wajib ada validasi media privat terpisah dengan bukti hash dan pembuatan eksklusif. SQL saja tidak memverifikasi filesystem.
4. Syarat alternatif mencakup pemeriksaan nama database, schema, hash baseline, kunci aplikasi, benturan UUID, judul, isi, slug dan alias, serta verifikasi jumlah dan hash akhir sebelum commit. Gunakan satu transaksi InnoDB dengan penanganan kegagalan server-side yang membatalkan seluruh perubahan. Uji dukungan blok SQL, delimiter, kegagalan di tengah proses, replay dan pemulihan pada replika yang setara. Hindari DDL, REPLACE, IGNORE dan upsert. Jika keselamatan transaksi atau file belum dapat dibuktikan, **tetap NO-GO**. Tidak ada SQL eksekusi yang disiapkan pada tahap review.

## Validasi aktual dan persetujuan tertunda

| Pemeriksaan lokal sesi ini | Lulus | Gagal | Lewat |
|---|---:|---:|---:|
| UUID, tipe dan slug staging terhadap inventaris WP | 113 | 0 | 0 |
| Keunikan UUID, slug, judul dan teks ternormalisasi pada skenario 63 News | 63 | 0 | 0 |
| Crosswalk dan alias ETL | 11 | 0 | 0 |
| Relasi dan posisi setelah pemetaan | 13 | 0 | 0 |
| Ukuran, SHA-256 dan path penyimpanan media | 127 | 0 | 0 |
| Konsistensi catatan GET/HEAD dengan 426 aturan lama | 426 | 0 | 0 |
| Pembacaan ulang tabel workbook dan pencocokan nilai | 13 | 0 | 0 |

Seluruh 49 pasangan foto dinilai, 48 mendukung kecocokan dan satu tidak mendukung. Hasil pemeriksaan log tidak mengubah 42 kegagalan HTTP historis. Tidak ada pengujian HTTP baru, eksekusi importer, regresi aplikasi atau akses database pada sesi ini. Lihat laporan awal untuk hasil eksekusi terdahulu. DNS, SSL dan PHP hosting tetap ditunda hingga 18 Desember 2026 pukul 13.00 WIB. Tidak ada tindakan otomatis pada waktu tersebut.

Sebelum langkah berikutnya, putuskan versi sumber, 56 kandidat, delapan konflik, bahasa, identitas dan field Portfolio, izin file serta keputusan URL. Setelah itu diperlukan simulasi ulang pada replika terbaru, validasi redirect dan persetujuan eksplisit terpisah untuk tindakan production.

