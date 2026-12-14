# Keputusan migrasi URL WordPress

Catatan historis sebelum penggantian konten dummy. Gunakan [laporan ETL WordPress](WORDPRESS_CONTENT_ETL.md), inventaris terbaru dan mapping terbaru untuk rilis hasil migrasi.

Operator dapat mengambil keputusan per kelompok di bawah. Filter kolom `decision_batch` pada [inventaris URL](wordpress-url-inventory.csv) untuk melihat anggota dan bukti. `duplicate_of` menghubungkan permalink query ke halaman atau media dari ID WordPress yang sama. Status HTTP query yang masih terbuka perlu dikonfirmasi sebelum dipromosikan.

| Kelompok keputusan | URL | Keputusan yang diperlukan |
|---|---:|---|
| Artikel yang belum termigrasi | 122 | Ada 61 artikel dan 61 query terkait. Putuskan apakah artikel dipublikasikan kembali sebagai satu batch atau disimpan privat. Jika hanya sebagian dipertahankan, catat ID dari log trafik, tautan masuk, atau kewajiban arsip. Saat artikel terbit, periksa canonical lalu tambahkan 301 untuk permalink dan query yang terbukti. |
| Media dan dokumen | 315 | Ada 160 URL file yang belum mempunyai pengganti terverifikasi dan 155 query lampiran. Gunakan backup/daftar media untuk memilih set yang perlu tersedia. Cocokkan gambar dengan file yang benar dan dokumen dengan checksum atau isi yang sama. Tetapkan prosedur akses jika dokumen privat. |
| Kategori, tag, dan kategori galeri atau portfolio | 38 | Putuskan apakah akan membuat halaman arsip setara berdasarkan taxonomy lama. Gunakan 301 hanya bila lingkup konten tujuan cocok. |
| Portfolio tersisa | 4 | Dua proyek dan dua query terkait. Cocokkan foto atau metadata proyek untuk **Paskal 23** dan **Chelsea’s Birthday Party**. Kandidat Chelsea saat ini berjudul generik, sehingga judul tidak cukup. |
| Arsip dan query lain | 19 | Delapan URL tanpa pengganti yang teridentifikasi dan sebelas query. Tinjau halaman test, galeri, author archive, query root lama, dan jenis arsip serupa sebagai batch. Tentukan mana yang perlu dipertahankan. |
| Legacy inactive | 7 | Jalankan pengarsipan privat per folder setelah pemeriksaan dependensi. Alias `/beta/about/` mempunyai 301 terverifikasi ke About dan sudah masuk kelompok siap. |

## Siap diterapkan setelah gate hosting

Mapping berisi 124 aturan 301. Seluruh 85 aturan sebelumnya tetap ada. Sebanyak 39 tambahan mencakup 11 portfolio, delapan gambar yang sama, empat pengganti relevan, 15 query alias yang diuji, dan satu alias legacy yang sudah menuju About. Pengganti relevan mencakup tiga artikel yang mempertahankan pokok pembahasan serta satu indeks portfolio. Home tetap memakai jalur pemilihan bahasa yang sudah ada.

Kandidat dengan nama file sama tetapi piksel atau aspek berbeda tetap menunggu keputusan. Inventaris tidak menambahkan status 410. URL yang belum cocok dengan route atau mapping memperoleh 404 bawaan aplikasi setelah cutover. Perlakuan untuk kelompok terbuka merupakan bagian dari keputusan operator sebelum promosi. [Mapping lengkap](wordpress-redirects.json)
