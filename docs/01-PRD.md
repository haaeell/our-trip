# PRD — Our Trip

Status: spesifikasi awal | Platform: responsive web, mobile-first | Bahasa: Indonesia

## 1. Masalah dan tujuan
Rundown dan catatan biaya sering tersebar di chat, spreadsheet dan catatan HP. Our Trip menyatukan jadwal, anggaran, pengeluaran, dan checklist di satu tempat yang dapat diakses bersama. Target awal adalah perjalanan Jogja; data model dapat mendukung banyak perjalanan tanpa menambah kompleksitas UX.

Tujuan: pengguna bisa mengetahui agenda berikutnya, mengubah jadwal, membuka lokasi, mencatat pengeluaran dan melihat sisa uang dengan cepat. Tidak ada panel admin. Tidak ada target komersial.

## 2. Pengguna dan akses
Owner membuat trip, mengatur budget/tanggal, mengundang/mencabut akses anggota, menghapus atau mengarsipkan trip. Member dapat membaca trip serta menambah, mengubah dan menghapus itinerary, transaksi dan checklist bersama; tidak dapat mengelola anggota, mengubah pengaturan trip atau menghapus trip. Semua data keuangan pada trip bersifat bersama, bukan dompet per orang.

## 3. Fitur dan acceptance criteria
| ID | Fitur | Kriteria penerimaan |
|---|---|---|
| F01 | Auth email/password | Register, verifikasi bila diaktifkan, login, logout, reset password, session restore; data tidak tampil sebelum session valid |
| F02 | My Trips | Daftar trip anggota, buat trip, buka trip terakhir yang masih diizinkan, empty state; trip arsip tetap dapat dibaca |
| F03 | Overview | Countdown sesuai timezone, agenda berikutnya, budget tersedia, aktual, proyeksi sisa, progres checklist; konsisten dengan modul lain |
| F04 | Itinerary | Pilih hari, CRUD kegiatan, status planned/done/skipped, urut waktu, deteksi overlap sebagai warning, link Maps, estimasi per kegiatan dan aktual dari expense |
| F05 | Budget | Batas budget trip, estimasi itinerary, total aktual, proyeksi, kategori, transaksi linked/unlinked, filter hari/kategori, indikator overbudget; angka konsisten |
| F06 | Checklist | CRUD item, kelompok kategori sederhana, tandai selesai, progress; perubahan anggota lain tersinkron |
| F07 | Collaboration | Owner dapat membuat undangan satu kali pakai dan mencabut anggota; member dapat keluar; user luar tidak bisa membaca/mengubah data melalui API |
| F08 | Settings | Owner edit nama, destinasi, tanggal, timezone, budget, arsip/hapus; validasi tanggal tidak mengeluarkan kegiatan yang ada |
| F09 | Realtime | Perubahan antar dua akun anggota terlihat tanpa reload manual pada koneksi normal; reconnect/refetch dan fallback manual refresh tersedia |
| F10 | Travel Mode | Fokus agenda saat ini/berikutnya pada overview, akses satu tap ke maps dan tambah pengeluaran. Halaman terpisah tidak wajib |
| F11 | Trip Summary | Ringkasan aktual, estimasi vs aktual dan aktivitas selesai; cukup gunakan Overview setelah trip berakhir |
| F12 | Pengingat push agenda | Atas permintaan pengguna: opt-in per perangkat, kirim untuk agenda planned sekitar 30 menit sebelum mulai sesuai timezone trip, tanpa duplikasi per perangkat; butuh pengirim terjadwal dan izin browser |

## 4. Prioritas
MVP: F01–F09; F10/F11 versi ringan setelah core stabil. F12 dan PDF diminta eksplisit pengguna setelah rancangan awal. PWA installable setelah aplikasi online berfungsi (tidak menjanjikan offline editing). Optional/backlog: offline data penuh, split bill, foto dan memories, export Excel, cuaca, peta rute otomatis, multi-currency, attachment bukti transaksi. Jangan implementasi backlog tanpa permintaan.

## 5. Aturan UX dan kualitas
- Satu navigasi bawah: Overview, Itinerary, Budget, Checklist. My Trips dan Settings melalui header.
- Tambah transaksi dapat dicapai maksimal dua tap dari Overview/Itinerary/Budget. Form tambah/edit menggunakan bottom sheet dengan submit jelas.
- CRUD dan rekap konsisten setelah refresh; tidak ada data palsu saat production gagal.
- Mobile 320px ke atas tanpa overflow; readable, fokus keyboard, kontras memadai, koneksi gagal tidak menyebabkan kehilangan data form.
- Data antarakun diisolasi server-side; test via API, bukan hanya menyembunyikan tombol.

## 6. Batasan / keputusan sementara
Nama Our Trip, palet cream/green, email/password, link undangan dan metode estimasi adalah keputusan rancangan awal. Data jadwal dan budget Jogja asli belum lengkap; masukkan melalui CRUD setelah sistem berfungsi. Penghapusan trip adalah aksi owner dengan konfirmasi nama, bukan bagian flow biasa.
