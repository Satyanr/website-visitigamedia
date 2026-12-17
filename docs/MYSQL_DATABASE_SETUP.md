# Setup MySQL/MariaDB di cPanel

1. Di cPanel buka **Manage My Databases** atau **MySQL Databases**. Untuk instalasi baru buat database dan user khusus dengan prefix akun. Untuk instalasi existing, periksa nama lengkap dan grant dari konfigurasi privat environment tersebut. Jangan gunakan nama, user, atau database WordPress.
2. Buka phpMyAdmin untuk database baru. Di tab Import, jalankan `qwords-private/database/001_initial.sql`, `002_report_index.sql`, lalu `003_news_slug_aliases.sql`. DDL MySQL dapat melakukan implicit commit. Jika langkah bermasalah, inspeksi objek/version dan pulihkan backup database khusus sebelum mencoba ulang.
3. Pastikan `SELECT version FROM schema_versions ORDER BY version` menampilkan 1, 2 dan 3. Aplikasi memerlukan CRUD tabel website, akses read-only terhadap versi, dan SELECT/UPDATE tabel admin. Gunakan user instalasi terpisah bila panel mendukung grant per tabel. Runtime tidak perlu CREATE, DROP, FILE, SUPER, GRANT atau akses database lain. Jika panel hanya memberi akses tingkat database, pastikan user terbatas pada database dedicated dan mintakan grant minimum ke Qwords.
4. Di PHP Selector domain staging pilih PHP 8.4 (kode minimum 8.2). Aktifkan `pdo_mysql`, `fileinfo`, `session`, `openssl`, `dom`, `mbstring`, `json`, `libxml`; aktifkan `curl` hanya untuk DeepL. Set `display_errors=Off`. Konfirmasi versi MariaDB/MySQL, InnoDB dan utf8mb4. Local fixture menggunakan MariaDB 10.4.32. Runner CI disiapkan untuk MariaDB 10.11.
5. Salin private config example ke `qwords-private/config.php`. Isi host, port, nama, user dan password dari panel. Siapkan path sesi dan media permanen di luar semua document root. Isi `app_secret` acak dan key ekspor terpisah bila memakai API. Kedua nilai hanya pada config privat.
6. Isi data melalui prosedur [Migrasi Data](SUPABASE_DATA_MIGRATION.md). Buat admin dengan [Admin Setup](ADMIN_SETUP.md).

Jangan jalankan installer atau migrasi sebagai route HTTP. SQL dan CLI tools terdapat di bagian private dari artifact.

## Upgrade 002 ke 003

Untuk database CMS yang sudah berisi data, tunggu persetujuan perubahan, pastikan backup SQL terbaru tersedia dan hentikan perubahan skema lain selama impor. Gunakan file dari revisi yang sudah diuji. Build dan verifikasi ZIP tidak menjalankan SQL. Versi 1 pada JSON importer menunjukkan format ekspor.

1. Di phpMyAdmin pilih database CMS yang disetujui. Jalankan pemeriksaan awal berikut di tab **SQL** dan simpan hasilnya.

```sql
SELECT DATABASE(), VERSION(), @@SESSION.foreign_key_checks;
SELECT version, applied_at FROM schema_versions ORDER BY version;
SHOW CREATE TABLE news;
SHOW CREATE TABLE schema_versions;
SELECT TABLE_NAME FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('news_slug_aliases', 'news_slug_aliases_archive');
SELECT COUNT(*) AS news_before FROM news;
```

2. Untuk upgrade dari 002, pastikan versi 1 dan 2 tersedia, InnoDB aktif, `news.id` adalah PK CHAR(36) ascii_bin, dan `schema_versions.version` adalah PK INT UNSIGNED dengan default CURRENT_TIMESTAMP pada `applied_at`. Pastikan akun instalasi dapat membaca metadata, membuat tabel dan FK serta membaca dan menambah riwayat versi. Jika ada arsip, hentikan impor dan tinjau pemulihan via CLI. Jika tabel aktif sudah ada, tinjau `SHOW CREATE TABLE news_slug_aliases` terlebih dahulu.
3. Di **Import**, pilih hanya `server/qwords/database/003_news_slug_aliases.sql` (format SQL, UTF-8). Biarkan pemeriksaan foreign key aktif. Jalankan seluruh file dalam satu sesi. Jangan impor ulang 001, 002, dump atau recovery seed.
4. Jika ditampilkan, `migration_003_ok` dan `version_3_present` harus sama-sama 1. Jika struktur tidak cocok, INSERT dapat memengaruhi nol baris tanpa error SQL. Selalu jalankan verifikasi berikut.

```sql
SELECT version, applied_at FROM schema_versions ORDER BY version;
SHOW CREATE TABLE news_slug_aliases;
SELECT COUNT(*) AS news_after FROM news;
SELECT COUNT(*) AS aliases, COUNT(*) - COUNT(n.id) AS orphans
FROM news_slug_aliases a LEFT JOIN news n ON n.id = a.news_id;
```

Pastikan versi 1 dan 2 beserta waktunya tetap, versi 3 muncul sekali, jumlah News tetap saat tidak ada penulisan, dan orphan nol. Tabel baru seharusnya kosong. Cocokkan InnoDB, utf8mb4_unicode_ci, PK penuh `old_slug VARCHAR(120)` dan `news_id CHAR(36)`, keduanya ASCII ascii_bin NOT NULL, dengan FK ke `news(id) ON DELETE CASCADE`. Jangan menguji DELETE pada data produksi.

Jika ada error atau hasil berbeda, hentikan rilis. DDL dapat tersimpan walaupun INSERT gagal. Periksa objek dan riwayat tanpa menghapus atau menandai versi secara manual. Setelah masalah diselesaikan, 003 dapat diulang pada tabel yang kompatibel tanpa mengubah waktu sebelumnya. CLI privat `seo-migration.php --rollback` mengarsipkan tabel dan mempertahankan riwayat. Preflight gagal selama tabel tidak aktif. Gunakan `--apply` untuk mengembalikan arsip dan memvalidasi ulang setelah disetujui.
