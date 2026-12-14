# Audit aplikasi legacy Visitiga Media

Audit GET publik pada 14 Desember 2026. Respons dicatat sebelum perubahan. Header yang diperiksa tidak mengungkap versi PHP atau mengirim CSP untuk keenam entry point. Kondisi ini tidak memastikan perilaku PHP, aset, atau CSP setelah aturan root baru dipasang.

| Kandidat | Bukti publik | Pemeriksaan operator sebelum masuk allowlist |
|---|---|---|
| `beta` | Entry `/beta/` 200 tanpa redirect dengan body kosong pada GET langsung. Salinan terindeks menampilkan situs Visi Tiga Media. `/beta/about/` menuju `/about/` dengan satu redirect. `/beta/about-us/` mengembalikan 404. | Tentukan entry point yang dipakai, alasan body kosong, serta apakah deep link seharusnya tetap di bawah `/beta/`. Periksa rewrite child dan aset. [Situs beta](https://visitigamedia.com/beta/) |
| `brochure` | Entry mengembalikan 403 tanpa redirect. | Verifikasi nama entry file atau URL brosur yang dipublikasikan, ACL dan status HTTP yang memang diharapkan. [Entry brosur](https://visitigamedia.com/brochure/) |
| `info` | Entry 200 tanpa redirect, judul PT. Visi Tiga Media. | Konfirmasi file entry, URL deep link bila ada, dan ketergantungan aset atau API. [Entry info](https://visitigamedia.com/info/) |
| `lms` | Entry 200 tanpa redirect, judul Home. `/lms/student-login` 200 dengan judul Login. Tautan halaman depan `/lms/detail-course/MK0001` mengembalikan 404. | Identifikasi alasan 404, versi PHP dan ekstensi LMS, rewrite untuk course yang valid, dan host aset. Uji login dengan akun uji di replika terotorisasi. [Portal LMS](https://visitigamedia.com/lms/) |
| `smart-classroom` | Entry 200 tanpa redirect, judul Smart Room Simulation. | Uji simulator serta URL aset dan tindakan yang dipakai operator. Pastikan CSP root tidak memblokir fitur simulasi. [Smart Room Simulation](https://visitigamedia.com/smart-classroom/) |
| `uai` | Entry 200 tanpa redirect, judul Smart ClassRoom. | Uji navigasi, aset, dan fungsi aplikasi pada PHP existing. Konfirmasi scope CSP. [Smart ClassRoom](https://visitigamedia.com/uai/) |

`QWORDS_LEGACY_APPS` masih kosong. Sebelum cutover, setiap aplikasi yang harus tetap tersedia membutuhkan bukti di host Qwords yang representatif. Salin aturan root dan child ke replika yang disetujui, catat handler/PHP per aplikasi, lalu bandingkan status GET/HEAD, Location, tipe respons, autentikasi, aset, dan CSP pada entry dan minimal satu deep link yang sah. Cocokkan pengaturan DirectoryIndex, inheritance rewrite, Alias/symlink dan aturan override child. Persetujuan hanya diberikan untuk aplikasi yang lulus.

Backup dan `cgi-bin` tetap di luar allowlist. Inventarisasikan backup dan pindahkan ke lokasi privat hanya melalui cutover yang disetujui. ACME dibatasi ke nama token di `/.well-known/acme-challenge/`. Untuk verifikasi Google, operator mengidentifikasi nama dan isi file Search Console yang asli. Gunakan `QWORDS_GOOGLE_VERIFICATION` untuk satu nama file root yang tepat. Simpan file asli di root dan verifikasi dengan GET. Apache lokal membuktikan file verifikasi yang berbeda tetap 404 dan file PHP dispatcher tidak dapat diakses langsung.
