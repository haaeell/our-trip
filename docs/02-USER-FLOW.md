# User flow & screen behavior

## Entry dan Auth
Buka app → restore session → jika belum login, Login/Register → jika ada invite URL, login terlebih dahulu lalu halaman konfirmasi gabung → My Trips atau trip terakhir yang masih dapat diakses. Reset password melalui email, redirect URL terdaftar. Tampilkan error jelas jika link expired/tidak valid; jangan otomatis bergabung tanpa tindakan konfirmasi.

## My Trips → Create Trip
List trip aktif dan arsip (filter). Card berisi nama, destinasi, tanggal, status waktu dan ringkasan budget. CTA Buat perjalanan membuka sheet: nama, destinasi, tanggal mulai/selesai, total budget, timezone default Asia/Jakarta. Setelah submit, RPC membuat trip + membership owner + kategori default secara atomik. Masuk Overview. Jika belum ada trip, tampilkan CTA utama, bukan dashboard kosong dengan angka palsu.

## Overview
Header back/switch trip, nama, settings. Hero ringkas (destinasi, tanggal, countdown atau status). Ringkasan budget aktual dan estimasi/proyeksi yang dibedakan. Agenda sedang berjalan dan berikutnya (jika ada), checklist progress, quick action Tambah pengeluaran. Klik agenda ke detail/Itinerary; klik ringkasan ke Budget. Jika trip telah selesai, tampilkan summary dan status perjalanan; tidak perlu halaman duplikat.

## Itinerary
Pilih tanggal dengan date strip horizontal yang dapat di-scroll (hanya strip, bukan seluruh viewport). Default hari ini apabila dalam periode, jika belum mulai pilih hari pertama, jika sudah lewat pilih hari terakhir. Timeline urut jam, card padat berisi rentang jam, judul, lokasi, estimasi/aktual bila relevan, status. Tap card membuka detail, navigasi lokasi, edit, tandai selesai/dilewati, tambah pengeluaran linked. Tombol + membuka form tanggal (default yang dipilih), jam mulai/selesai, judul, kategori, lokasi, link Maps, estimasi rupiah, notes. Konfirmasi overlap tetapi tidak memblokir. Status tidak berubah otomatis karena jam lewat. Penghapusan kegiatan yang memiliki expense ditolak sampai transaksi dipindah atau dilepas dari kegiatan.

## Budget
Ringkasan batas budget, aktual, sisa aktual, proyeksi sisa. Ringkasan kategori dengan bar horizontal; filter tanggal/kategori untuk list transaksi, jangan mengubah ringkasan trip global secara diam-diam. CTA Tambah pengeluaran membuka sheet: judul, kategori, nominal, tanggal, kegiatan opsional, catatan. Kategori default mengikuti itinerary tetapi editable. Tidak perlu mengisi kegiatan untuk biaya hotel, parkir atau pembelian tak terencana. Edit/hapus expense dengan konfirmasi hapus. Tampilkan ringkasan per hari yang benar dan label filter aktif. Budget diubah hanya lewat Settings oleh owner.

## Checklist
Kelompok Barang bawaan, Persiapan, Lainnya (atau kategori string). Item dengan checkbox, tambah/edit/hapus, progres selesai/total. Tidak perlu assignment atau reminder untuk MVP. Jika total nol, tampilkan empty state dan progress 0%.

## Settings & Members
Owner edit trip, kategori default dapat ditambah/diubah; kategori terpakai tidak boleh dihapus sebelum dipindah. Owner membuat link undangan, copy/share secara manual, melihat anggota, revoke akses, revoke undangan. Member melihat info anggota dan bisa keluar. Jangan tampilkan email anggota dari tabel auth; gunakan nama display yang dimasukkan saat bergabung. Owner tidak boleh keluar atau dihapus sebelum fitur transfer ownership tersedia (di luar MVP). Arsip membuat trip read-only untuk keduanya, owner dapat restore/hapus atau mencabut akses. Hapus trip perlu ketik nama trip dan dialog eksplisit; cascading delete hanya untuk trip tersebut.

## Navigation dan error
Gunakan hash navigation sederhana untuk back/forward browser dan URL halaman, misalnya `#/trips`, `#/trips/:id/itinerary`; invite route terpisah. Trip id dari URL wajib diverifikasi melalui API/RLS. Jika akses dicabut, kosongkan state trip dan pindah My Trips. Form dirty diberi peringatan saat ditutup; submit disabled selama request. Error mempertahankan input, success menutup sheet dan update data server; tidak ada tombol mati. Logout membersihkan state/cache sensitif dan subscription. Back browser, keyboard dan safe-area tidak boleh menghalangi tombol form.
