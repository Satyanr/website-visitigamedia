# Sinkronisasi CMS melalui CLI privat

**Tahan import.** Paket 17 Desember 2026 hanya untuk review. Tidak ada persetujuan bawaan. Jangan menyalin isi paket ke public_html. Tidak ada pemanggilan otomatis saat build, deployment atau request HTTP.

## 1. Pastikan baseline dan sumber

1. Minta pemilik mengesahkan ekspor publik terbaru berdasarkan waktu, hash dan isi. Ekspor publik tidak menyertakan draft News, alias, akun dan data operasional. Tinjau draft terpisah pada sumber yang berwenang. Jangan mengasumsikan item yang tidak diekspor harus dihapus.
2. Setelah izin pemeriksaan, pilih database CMS yang tepat di phpMyAdmin. Jalankan `inventory.sql` dan `verify.sql` sebelum perubahan. Keduanya hanya SELECT. Pastikan nama database visitiga_webcms_prod, foreign_key_checks=1, versi 1, 2, 3 dan tidak ada orphan atau slug ambigu. Simpan seluruh hasil secara privat, jangan mengirim password, hash akun atau konfigurasi. Catat versi dan timestamp. Nilai db_row_sha256 untuk perbandingan SQL sebelum dan sesudah menggunakan representasi database. Nilai source_hash di CSV memakai JSON dengan kunci terurut dan waktu UTC. Jangan membandingkan dua format hash tersebut secara langsung.
3. Bila sumber, ID, relasi, alias, status, waktu, hash atau storage berbeda dari baseline yang direview, hentikan dan rekonsiliasi ulang pada replika. Periksa juga file media lama. Importer hanya menguji jalur yang dipilih. Selesaikan keputusan sumber bahasa, media, izin publikasi, dan relevansi URL sebelum cutover. Pertahankan penerjemahan manual dengan deepl_auth_key kosong.
4. Gunakan akun instalasi terbatas dan konfigurasi privat yang sudah tersedia di luar webroot. Importer memerlukan PHP CLI dengan pdo_mysql, mbstring, dom, fileinfo, JSON serta fungsi aplikasi yang dipaketkan. Gunakan PHP 8.4 yang sudah diverifikasi. Periksa izin SELECT pada tabel yang dirujuk, hak penguncian baris app_locks, INSERT hanya untuk tabel tujuan yang diperlukan dan akses file privat. Bila DirectAdmin tidak menyediakan Terminal/SSH, minta operator Qwords yang berwenang menjalankan CLI setelah persetujuan. Jangan menjalankan PHP di browser atau menempelkan JSON sebagai SQL.
5. Siapkan backup segar yang teruji dan salinan privat storage. Bekukan penulisan CMS, tugas maintenance serta perubahan media selama pemeriksaan akhir dan import. Tidak perlu menjalankan migrasi, SQL ETL lama atau recovery seed.

## 2. Siapkan paket secara privat setelah disetujui

Verifikasi SHA-256 ZIP terhadap laporan yang diterima melalui jalur tepercaya, lalu verifikasi anggota terhadap SHA256SUMS.txt. Ekstrak ZIP review ke direktori privat kosong, terpisah dari aplikasi aktif dan semua document root. File config.php harus tetap di lokasi privat operator. Jangan menyimpan secret di bundle, approval, log atau baris perintah.

Arsip media yang digunakan kembali adalah `wordpress-media-private.zip`, SHA-256 `0e3bf9fa74280098ecf5c71793ce4aab854e669ff0345b4734e4d5dc1c5ffe71`. Periksa hak penggunaan sebelum transfer. Siapkan hanya file terpilih dari arsip yang telah diverifikasi di `media/<SHA256(path logis)>` di samping bundle.json. Folder input berbeda dari media_path tujuan. Gunakan kolom storage dan sha256 pada media-decisions.csv. Jangan ekstrak langsung ke storage aktif. Periksa ruang disk, inode, kuota, izin minimal dan akses privat.

- Tahap artikel memakai bundle.json dan salinan approval.template.json bernama selection.json. Isi ids dengan UUID News yang disetujui satu per satu dari source.csv berstatus INSERT. Tidak boleh memilih konflik. Pastikan sha256 sama persis dengan file dan database sesuai target. Tinjau juga seluruh media yang direferensikan setiap UUID.
- Tahap media redirect opsional memakai redirect-media.json dan salinan redirect-approval.template.json bernama media-selection.json. Isi redirect_media dengan path logis yang disetujui, misalnya nilai kolom target dengan redirect_candidate=True. File yang sudah cocok menjadi UNCHANGED. File tambahan akan tersedia untuk publik setelah metadata diterapkan. Persetujuan media terpisah tidak menerbitkan konten.
- Jangan menggunakan semua ID secara otomatis. Daftar kosong tidak melakukan perubahan. Simpan approved=false hingga hasil dry-run dan daftar tindakan disetujui. Hash mengikat isi file dan rencana, bukan tanda tangan pemberi izin. Simpan bukti persetujuan dan batasi hak edit file.

## 3. Jalankan satu tahap per transaksi

Contoh dijalankan dari folder paket melalui terminal privat. Ganti path konfigurasi sesuai server. Ulangi prosedur dengan dua nama file tahap media bila telah diizinkan.

```sh
CONFIG=/lokasi/privat/config.php
BUNDLE=bundle.json
SELECTION=selection.json
php cli/tools/content-sync.php --dry-run "$CONFIG" "$BUNDLE" "$SELECTION" > plan-before.json
```

Pastikan exit code 0, database sesuai, diff berisi tepat ID yang dipilih, status publikasi sesuai sumber, dan conflicts kosong. Periksa before, after, slug, refs, files, jumlah serta hash. Status present menandakan file fisik sudah ada. Bandingkan juga isi bundle dengan inventaris. Exit 2 menandakan konflik saat dry-run. Exit 1 menandakan penolakan atau kegagalan. Berhenti pada setiap hasil nonnol. Dry-run memakai transaksi READ ONLY tanpa penulisan file dari importer. Pengalihan output di atas menyimpan laporan di folder privat operator.

Setelah persetujuan eksplisit, ubah hanya approved menjadi true pada berkas pilihan. Ganti placeholder hash dengan nilai plan_sha256 dari dry-run yang baru ditinjau. Jalankan satu perintah setiap kali dan periksa hasilnya.

```sh
php cli/tools/content-sync.php --stage-media "$CONFIG" "$BUNDLE" "$SELECTION" HASH_SEBELUM > staged.json 2> staged.log
php cli/tools/content-sync.php --dry-run "$CONFIG" "$BUNDLE" "$SELECTION" > plan-ready.json
```

Tahap staging media memakai transaksi database read-only dan pembuatan file eksklusif. Tinjau ulang plan-ready.json. Semua jalur harus present=true, konflik kosong dan keputusan baris tetap sesuai. Gunakan hash **baru** dari plan-ready.json. Jika tindakan berubah di luar staging yang diharapkan, hentikan dan minta persetujuan ulang.

```sh
php cli/tools/content-sync.php --apply "$CONFIG" "$BUNDLE" "$SELECTION" HASH_SIAP > applied.json
php cli/tools/content-sync.php --dry-run "$CONFIG" "$BUNDLE" "$SELECTION" > plan-after.json
```

Apply mengambil lock CMS, memeriksa ulang rencana dan hash sumber serta tujuan, memasukkan metadata dan baris baru dalam satu transaksi InnoDB, lalu memeriksa ulang sebelum commit. Output apply adalah rencana yang dijalankan. Pastikan dry-run akhir seluruhnya UNCHANGED. Jangan menggunakan hash simulasi lokal di server.

## 4. Verifikasi dan penanganan kegagalan

- Jalankan ulang inventory.sql dan verify.sql. Bandingkan semua ID lama, hash baris, waktu publikasi, versi, relasi, alias serta data operasional dengan hasil awal. Jumlah akhir adalah baseline ditambah INSERT yang benar-benar disetujui. Periksa akses anonim draft, API, URL media GET/HEAD, checksum file, detail, canonical, sitemap, hreflang dan setiap mapping lama.
- Gagal sebelum commit akan membatalkan transaksi database. File yang telah ditaruh di storage tidak ikut rollback. Periksa staged.log dan dry-run baru. File identik bisa dipakai lagi. File yang berbeda, parsial, symlink atau metadata tanpa file memblokir proses. Jangan menimpa atau menghapus. Karantina dan rekonsiliasi oleh operator dengan persetujuan terpisah.
- Bila koneksi terputus, jangan asumsikan commit gagal. Lakukan pemeriksaan read-only dan dry-run ulang. Setelah commit tidak ada rollback destruktif otomatis. Hentikan cutover, jaga data masuk, pulihkan backup di replika terpisah dan susun tindakan koreksi yang disetujui. Jangan menimpa database aktif.
- Setelah semua keputusan tertutup, ekspor ulang CMS hasil rekonsiliasi dan bangun ulang aplikasi dari ekspor itu. Ikuti runbook DirectAdmin dan minta persetujuan terpisah untuk deployment.
