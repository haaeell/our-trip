# Our Trip — Product & Development Brief

Paket dokumen untuk melanjutkan pembangunan website itinerary dan budgeting bersama menggunakan Codex. Nama Our Trip masih sementara. Dokumen berbahasa Indonesia; nama tabel, field, fungsi dan file menggunakan bahasa Inggris.

## Mulai dari sini
1. Ekstrak ZIP. Buka folder `our-trip` sebagai root workspace Codex (bukan hanya folder `docs`).
2. Buka Codex pada workspace tersebut. Salin seluruh isi `PROMPT.md` sebagai instruksi awal.
3. Codex membaca `AGENTS.md` dan seluruh spesifikasi, lalu membuat aplikasi secara bertahap. `PROGRESS.md` menjadi catatan kelanjutan antar sesi.
4. Buat project Supabase ketika fase integrasi dimulai. Masukkan Project URL dan Publishable key ke `.env.local` yang dibuat Codex. Jangan memasukkan secret/service-role key ke frontend atau percakapan.
5. Jalankan migration SQL yang telah direview pada project development, konfigurasi Auth, kemudian uji dengan dua akun sebelum deploy ke Vercel.

## Isi folder
| File | Fungsi |
|---|---|
| `AGENTS.md` | Instruksi permanen Codex pada repository |
| `PROMPT.md` | Prompt utama untuk memulai implementasi |
| `docs/01-PRD.md` | Tujuan, scope, fitur dan kriteria penerimaan |
| `docs/02-USER-FLOW.md` | Alur pengguna dan perilaku setiap halaman |
| `docs/03-UI-UX.md` | Design system, layout mobile-first dan spesifikasi layar |
| `docs/04-DATABASE.md` | Rancangan PostgreSQL, relasi, constraint, RLS dan RPC |
| `docs/05-BUSINESS-LOGIC.md` | Rumus budgeting, status, validasi dan sinkronisasi |
| `docs/06-TECHNICAL.md` | Stack, struktur project, Supabase dan deployment |
| `docs/07-IMPLEMENTATION-PLAN.md` | Roadmap implementasi, urutan kerja dan prompt lanjutan |
| `docs/08-TESTING.md` | Acceptance test, security test dan checklist release |
| `docs/09-DEMO-DATA.md` | Contoh data Jogja untuk desain dan pengujian |
| `PROGRESS.md` | Status awal, keputusan dan tempat mencatat perkembangan |

## Catatan
Paket ini sekarang mencakup aplikasi demo Milestone 1. Belum ada project Supabase, migration executable, kredensial, atau uji integrasi database. Jadwal 25–27 Desember 2026 dan nominal contoh bukan itinerary atau budget final. Tidak ada data personal asli dalam paket ini.

## Menjalankan demo Milestone 1
Node.js >=20.19.0. Jalankan `npm install`, buat `.env.local` berisi `VITE_DEMO_MODE=true`, lalu `npm run dev`. Buka URL Vite yang tercetak. `npm test` menjalankan test domain; `npm run build` menghasilkan static bundle di `dist/`. Data demo hanya di memori: reload mengembalikan contoh awal.

## Rekap dan PWA
Menu **Rekap** menampilkan budget trip, estimasi kegiatan, realisasi, proyeksi, rincian per hari dan kategori, serta kemajuan agenda dan checklist. Tombol **Unduh PDF** mengambil snapshot trip terbaru dari repository dan membuat PDF lokal di browser, termasuk daftar kegiatan dan transaksi. Estimasi per hari mengikuti tanggal kegiatan; realisasi per hari mengikuti tanggal transaksi. Uang muka terkait kegiatan mengurangi sisa estimasi kegiatan, tanpa dihitung dua kali dalam proyeksi. Transaksi sebelum atau sesudah tanggal trip tetap masuk total trip dan diberi rincian tersendiri.

Manifest, ikon 192/512 dan maskable, serta service worker tersedia untuk pemasangan di homescreen melalui HTTPS. Di Android/Chrome gunakan menu browser **Install app**; di iPhone/Safari gunakan **Bagikan → Tambahkan ke Layar Utama**. Service worker menyimpan shell dan aset statis saja. Data trip dan respons Supabase tidak disimpan di cache PWA; perubahan tetap membutuhkan koneksi. Pemasangan pada perangkat fisik belum diverifikasi.

Pengingat push agenda 30 menit sebelum mulai disiapkan melalui Supabase Edge Function dan migration tambahan. Langkah konfigurasi serta uji perangkat ada di [`docs/10-PUSH-REMINDERS.md`](docs/10-PUSH-REMINDERS.md). Tanpa migration, VAPID, function, dan cron yang aktif, push belum dikirim.

## Supabase development (Milestone 2)
Salin `.env.example` ke `.env.local`, isi **Project URL** (hanya `https://PROJECT.supabase.co`, tanpa path) dan **publishable key**; set `VITE_DEMO_MODE=false`. Jangan taruh key di `.env.example` atau kirim secret/service-role key. Migration `supabase/migrations/202612130001_initial.sql` dan `supabase/migrations/202612130002_itinerary_expense_cascade.sql` dibuat untuk project **development** dan belum diterapkan ke project remote; terapkan berurutan sesuai nama file. Tinjau SQL sebelum menerapkannya melalui SQL Editor atau CLI Supabase, kemudian aktifkan Email/Password Auth serta atur Site URL/redirect lokal dan production di dashboard. Pengujian akun nyata dan RLS lewat API diperlukan sebelum menganggap integrasi selesai. Lokal PostgreSQL bisa menguji syntax dan smoke policy dengan `tests/supabase-bootstrap.sql` dan `tests/migration-smoke.sql`; itu bukan pengganti tes Supabase.

## Deploy ke shared hosting (subdomain)
Repo ini sekaligus menjadi document root subdomain, jadi aplikasi disajikan dari `dist/`:
- `dist/` ikut di-commit karena build dilakukan lokal. Setelah mengubah source: `npm run build`, lalu commit `dist/` dan push.
- `.htaccess` di root repo menolak berkas sumber (`.git`, `src`, `docs`, dll.), memaksa HTTPS, dan me-rewrite request ke `dist/`. `public/.htaccess` disalin Vite menjadi `dist/.htaccess` untuk aturan cache dan header keamanan.
- Di server cukup `cd ~/public_html/our-trip.mandiridev.my.id && git pull`; Node/npm tidak diperlukan di server.
- Syarat: `mod_rewrite` aktif dan `AllowOverride` mengizinkan `.htaccess` (default cPanel). Jika SSL subdomain belum terbit, komentari dua baris redirect HTTPS di `.htaccess` sampai AutoSSL selesai.
- Tambahkan `https://our-trip.mandiridev.my.id` ke Supabase Auth **Site URL** dan **Redirect URLs** agar konfirmasi email dan reset password kembali ke domain ini.
