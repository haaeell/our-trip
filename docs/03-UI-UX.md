# UI/UX — Mobile-first travel app

## Visual direction
Minimalist travel journal, bukan template dashboard admin. Tenang, premium, sederhana; hierarki jelas, sedikit card, satu warna aksen, tanpa gradient mencolok, glassmorphism, atau shadow berlebihan. Foto destinasi opsional; tidak perlu mengambil gambar eksternal untuk MVP.

| Token | Nilai awal |
|---|---|
| Background | #F8F7F4 |
| Surface | #FFFFFF |
| Primary | #244438 |
| Primary light | #E8F0EA |
| Accent | #96B6A0 (dekorasi, bukan teks kecil) |
| Text | #222222 |
| Muted text | #626B65 |
| Border | #E3E6E0 |
| Danger | #B42318 |
| Warning | #946200 |
| Font | Plus Jakarta Sans, fallback system sans |
| Radius | 12px card, 10px input, 20px sheet top |
| Spacing | 4, 8, 12, 16, 20, 24, 32px |

Body 14–16px, heading 20–26px, caption minimum 12px, financial figures tabular. Jangan semua huruf uppercase. Pastikan kontras WCAG AA, status tidak hanya warna. Ikon Lucide 18–24px, stroke konsisten, label untuk aksi utama. Gunakan focus ring nyata.

## Layout mobile
- Target 320–430px; padding horizontal 16px (12px pada layar kecil). Konten tidak menempel tepi. Header ringkas, judul, back/switch trip dan settings.
- Bottom nav tetap: Overview / Itinerary / Budget / Checklist. Label + icon, active indicator understated, safe-area inset bottom. Isi halaman diberi padding bawah sesuai nav, CTA jangan tumpang tindih. Target touch minimum 44px.
- Bottom sheet: judul, close, field berlabel, error inline, CTA full width, sticky footer jika panjang, scroll internal saat keyboard muncul. Escape/backdrop handling, focus trap dan return focus; konfirmasi dirty. Delete destructive terpisah.
- Mobile tanpa tabel lebar; gunakan list dengan judul kiri dan nominal kanan. Date strip horizontal boleh scroll sendiri. Desktop >=768px: content width nyaman, grid ringkasan dua/tiga kolom, nav dapat tetap bawah atau pindah header; hindari stretching panjang, layout tidak wajib sidebar.

## Wireframe tekstual
### Overview
```
‹ My Trips        Jogja Trip       [Settings]
YOGYAKARTA
25–27 Desember 2026 · 12 hari lagi (dinamis)
┌ Sisa budget aktual ─────────────────┐
│ Rp2.720.000         9% terpakai     │
│ [progress]                         │
│ Aktual Rp280.000 / Rp3.000.000      │
│ Proyeksi sisa Rp2.520.000           │
└────────────────────────────────────┘
Agenda berikutnya                    Lihat semua
07.00  Sarapan Kopi Klotok      [Maps]
Checklist persiapan                 2/8
[ + Catat pengeluaran ]
Overview   Itinerary   Budget   Checklist
```
Angka dan countdown hanya contoh desain. Gunakan perhitungan actual, bukan hardcode.

### Itinerary
```
Itinerary                               [+]
[Jum 25] [Sab 26] [Min 27]
Jumat, 25 Desember           2/6 selesai
07.00 – 08.30  ● Sarapan Kopi Klotok
                Makanan · Rp100.000 estimasi
                Rp85.000 aktual  [Selesai]
08.30 – 09.30  │ Perjalanan ke Palagan
                Transportasi · belum selesai
09.30 – 10.30  ● Palagan Milk and Matcha
                Rp80.000 estimasi
[ Ringkasan hari: estimasi | aktual ]
```
Timeline tipis, jam terbaca jelas, detail catatan tidak mengganggu list, status text/chip sederhana. Kegiatan skipped visual muted, tetap bisa diedit. Jangan menandai selesai hanya karena waktu sudah lewat.

### Budget
Hero sisa aktual, angka budget dan spent, bar capped 100% dengan label jika overbudget. Estimasi awal dan proyeksi sisa di bawah, diberi penjelasan singkat. Kategori pakai horizontal bar CSS (Chart.js opsional; jangan donut). Section transaksi: filter, tanggal sebagai header, nama/kategori di kiri, nominal kanan. Tombol tambah menonjol tapi tidak menutup list. Tampilkan pengeluaran minus dengan label overbudget, bukan disembunyikan.

### Checklist
Header + tambah, progress count/bar, kelompok item, checkbox besar dan teks strike-through setelah selesai. Edit/delete di menu konteks; empty group tidak perlu card kosong.

### Auth, My Trips, Settings
Auth satu kolom dengan judul singkat, input berlabel, tombol jelas, feedback verifikasi/reset. My Trips list card dengan tanggal/status dan CTA create. Settings section form dasar, budget, anggota, kategori, danger zone. Tidak ada admin panel terpisah.

## State wajib
Loading skeleton tanpa flash konten; empty state dengan CTA relevan; error message dan retry; offline banner, submit tidak mengaku tersimpan; success toast singkat; disabled state jelas; confirm destructive. Respect `prefers-reduced-motion`. Transisi 150–220ms. Gunakan semantic button, accessible name untuk icon-only, status live region untuk feedback. Jika browser tersedia, capture dan review screenshot sendiri pada 320, 375, 390, 430, 768, 1440px.
