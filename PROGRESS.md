# Development progress

Last baseline: aplikasi demo tersedia; integrasi Supabase dan verifikasi production masih berlangsung, 13 December 2026.

- [x] Initial product concept and technology decision documented
- [x] Initial PRD, UX, database, business logic and testing specifications drafted
- [x] Milestone 1 — UI foundation and demo
- [ ] Milestone 2 — Supabase & Auth
- [ ] Milestone 3 — Core CRUD
- [ ] Milestone 4 — Collaboration & realtime
- [ ] Milestone 5 — Polish & QA
- [ ] Milestone 6 — Deployment & PWA

## Initial decisions
- Supabase online source of truth; frontend-only architecture. Vite added only as development/build tool for production Tailwind and modules.
- Name Our Trip, green/cream theme, owner/member roles, email/password, 48h one-use invite and forecast formula are initial design choices; revise with user guidance as needed.
- Seven app tables (including invitations) instead of six initially proposed; secure join flow requires invitation state. No split bill, weather or offline edits in MVP.
- Demo dates/nominals illustrative; actual trip details are not provided in full.

## Blockers / dependencies
- Project URL dan publishable key sekarang ada di `.env.local` (diabaikan Git); belum ada migration remote maupun akses database untuk verifikasi akun sungguhan. `.env.example` kembali menjadi template tanpa kredensial.
- App demo, SQL migration dan Auth client tersedia; uji lokal lulus, tetapi migration remote, Auth dua akun, RLS API dan deployment belum terverifikasi.

## Session log (append as work progresses)
Template:
- Date / milestone:
- Implemented / files:
- Decisions / deviations and reasons:
- Commands / actual test results:
- Remaining issues / blockers:
- Next concrete action:

## Session log — 13 December 2026 / Milestone 1
- Implemented / files: `index.html`, `src/main.js`, `src/styles.css`, `src/demo.js`, `src/domain.js`, `tests/domain.test.js`, Vite/Tailwind config, `package.json` + lockfile, icon, `.env.example`, `.gitignore`. Hash route My Trips/Auth layout, Overview, Itinerary, Budget, Checklist; demo create trip, CRUD activity/expense/checklist, filter, status, bottom sheet, offline/error/empty states. Visual mobile-first cream/green.
- Decisions / deviations and reasons: fixture Jogja default seluruhnya planned dan tanpa transaksi (sesuai docs/09); simulasi contoh jelas berlabel. Demo hanya aktif dengan `VITE_DEMO_MODE=true`, in-memory dan direset saat reload; `.env.local` lokal diabaikan Git. Auth layout menjelaskan login riil menunggu milestone 2; tidak mengklaim autentikasi. Repository demo terpisah dari domain dan UI. Belum ada Supabase credentials.
- Commands / actual test results: `npm install` sukses (0 vulnerabilities); `npm test` 3/3 pass; `npm run build` sukses (Vite 7.3.8, JS 72.68 kB sebelum gzip). Browser Playwright: halaman utama dan keempat modul dicek pada 320/375/390/430/768/1440px; `document.documentElement.scrollWidth` sama dengan viewport pada 24 kombinasi, tanpa alert. Form create trip, tambah expense, kegiatan, item checklist dan toggle diuji; sisa budget dari Rp3.000.000 menjadi Rp2.980.000 setelah expense Rp20.000; progress checklist 3/9. Screenshot Budget 375px ditinjau. Console terakhir 0 errors/0 warnings. Bug `structuredClone` objek Alpine proxy ditemukan lewat browser lalu diperbaiki; test/build dijalankan ulang setelah perubahan.
- Remaining issues / blockers: Tidak ada Supabase project, Auth, database, migration atau uji dua akun; sehingga belum ada persistensi. Screenshot otomatis belum ditinjau untuk semua ukuran dan sheet di keyboard mobile belum diuji di perangkat fisik.
- Next concrete action: Milestone 2 — buat migration SQL versioned berikut RLS/RPC dan repository/Auth Supabase; uji pada development database yang diizinkan ketika URL + publishable key/project tersedia. Demo tetap pilihan eksplisit.

## Session log — 13 December 2026 / Milestone 2 (parsial)
- Implemented / files: `supabase/migrations/202612130001_initial.sql` (7 tabel, constraints, RLS, column grants, triggers, fungsi create/update/archive/delete trip, invitation/join/member, publication); `src/supabase.js` repository + client; `src/main.js` auth email/password/register/reset/session/logout, route guard, repo production; `index.html` form Auth. `tests/supabase-bootstrap.sql` + `tests/migration-smoke.sql` untuk PostgreSQL lokal. Supabase JS ditambah ke lockfile.
- Decisions / deviations and reasons: User mengisi URL/key di `.env.example`; dipindahkan secara lokal ke `.env.local` (permission 600, gitignored) dan `.env.example` dipulihkan ke placeholder. Project URL dinormalisasi menjadi origin Supabase karena memiliki path tambahan. `VITE_DEMO_MODE=false`; demo tetap hanya eksplisit. Tidak menjalankan migration ke remote: SQL harus direview dan project development dipastikan; key browser tidak menyediakan akses administratif.
- Commands / actual test results: `npm install @supabase/supabase-js` sukses (0 vulnerabilities); `npm test` 3/3 pass; `npm run build` sukses. PostgreSQL 18 lokal: bootstrap + migration + smoke owner/member/outsider/undangan sekali pakai sukses (`psql -v ON_ERROR_STOP=1 -d our_trip_migration_check -f tests/supabase-bootstrap.sql -f supabase/migrations/202612130001_initial.sql -f tests/migration-smoke.sql` setelah create DB baru); publication smoke mengeluarkan warning `wal_level` lokal bukan logical. Browser Playwright Auth pada 320px: form tampil, demo banner tersembunyi, tidak overflow, tanpa alert atau console error. Tidak ada login akun nyata ataupun pengujian RLS remote.
- Remaining issues / blockers: Milestone 2 BELUM selesai. Migration belum diterapkan ke Supabase development; cek RLS dengan JWT owner/member/outsider/anon di project development, redirect email, login/reset dan persistensi real. Invitation UI, settings dan realtime belum dibuat (milestone selanjutnya). DB sementara `our_trip_migration_check` hanya untuk syntax/smoke lokal.
- Next concrete action: Review SQL migration, konfirmasi project development, terapkan manual di Supabase development setelah persetujuan; uji register/verification/login/reset serta empat role melalui API. Perbaiki masalah SQL/integrasi yang ditemukan, baru tandai Milestone 2 selesai.

## Session log — 13 December 2026 / Milestone 2 (audit lanjutan)
- Implemented / files: Migration awal diaudit dan diperbaiki sebelum remote: trigger konten memegang lock trip melalui `SECURITY DEFINER` dengan `search_path` kosong, menolak tulis arsip, hak fungsi private dibatasi. `src/main.js` membersihkan state pada logout/pergantian akun, menolak respons lama dan memberi pesan bila schema belum diterapkan; `src/supabase.js` mempertahankan kode error PostgREST. `tests/migration-smoke.sql` diperluas untuk anon/owner/member/outsider, immutable `trip_id`, created_by, FK kegiatan terkait, arsip, perubahan tanggal, penghapusan cascade, token sekali pakai.
- Decisions / deviations and reasons: Permintaan “implement” tidak menentukan bahwa project yang terhubung adalah development; sesuai AGENTS, migration remote belum dijalankan. Audit read-only remote sebelumnya membuktikan Auth tersedia, tetapi ketujuh tabel belum ada (PGRST205); tidak ada tindakan remote saat sesi ini.
- Commands / actual test results: PostgreSQL 18 lokal: `dropdb our_trip_migration_check && createdb our_trip_migration_check && psql -v ON_ERROR_STOP=1 -d our_trip_migration_check -f tests/supabase-bootstrap.sql -f supabase/migrations/202612130001_initial.sql -f tests/migration-smoke.sql` sukses; warning publication `wal_level` lokal bukan logical. `npm test` 3/3 pass, `npm run build` sukses. Playwright route private tanpa session pindah ke `#/auth`, tidak menampilkan data trip dan tidak overflow pada viewport yang aktif.
- Remaining issues / blockers: Milestone 2 tetap parsial: belum ada penerapan migration di Supabase development dan belum ada JWT/account untuk pengujian Auth/RLS remote. Pengujian PostgreSQL lokal memakai stub Auth, bukan Supabase API. Jangan anggap migration production aman tanpa review dan uji development.
- Next concrete action: Pastikan URL `.env.local` adalah project development. Setelah izin eksplisit menerapkan migration ke project development, jalankan SQL di sana; verifikasi schema, Auth, CRUD dan akses anon/owner/member/outsider dengan akun nyata. Perbaiki error yang ditemukan sebelum menandai Milestone 2 selesai.

## Session log — 13 December 2026 / Persiapan GitHub
- Implemented / files: menyiapkan repository Git untuk remote `https://github.com/haaeell/our-trip.git`; tidak mengubah milestone. `.env.local`, `dist/`, `node_modules/`, dan artefak browser diabaikan Git.
- Commands / actual test results: `git ls-remote https://github.com/haaeell/our-trip.git` tidak mengembalikan ref (remote kosong); `npm test` 3/3 lulus; `npm run build` sukses (Vite 7.3.8). Pemeriksaan pola key pada source/docs/migration tidak menemukan kredensial; `.env.example` masih placeholder.
- Remaining issues / blockers: Build sukses bukan bukti kesiapan production. Migration remote belum diverifikasi; login nyata, RLS dua akun, dan fitur MVP lain belum lengkap. Jangan deploy production sebelum release gates docs/08-TESTING.md terpenuhi.
- Next concrete action: setelah push, terapkan migration di project development yang dipastikan, uji Auth/RLS API, lanjutkan milestone 2–5, baru verifikasi deployment.

## Session log — 13 December 2026 / Deploy shared hosting (subdomain)
- Implemented / files: `.htaccess` root repo (tolak `.git`/`src`/`docs`/`node_modules`/berkas sensitif, paksa HTTPS, rewrite ke `dist/`) dan `public/.htaccess` (Vite menyalinnya ke `dist/.htaccess`: cache immutable untuk js/css/woff2, `no-cache` HTML, header keamanan, deflate). `dist/` kini ikut di-commit dan `.gitignore` tidak lagi mengabaikannya; dokumen deploy ditambahkan ke `README.md`. `src/supabase.js` mengembalikan `detectSessionInUrl: true` agar tautan konfirmasi email dan reset password Supabase diproses klien.
- Decisions / deviations and reasons: Sesuai permintaan pengguna, repo tetap berada di dalam document root subdomain `public_html/our-trip.mandiridev.my.id`; karena itu tidak memakai `rsync` dan tidak build di server. `.htaccess` root menyajikan `dist/` agar `.git`/sumber tidak pernah tersaji. Publishable key tertanam di bundle `dist/` yang di-commit (kunci publik); tidak ada service-role/secret. CSP tidak ditambahkan karena Alpine membutuhkan `unsafe-eval` dan belum diuji. Redirect HTTPS bisa memutus akses bila SSL subdomain belum aktif.
- Commands / actual test results: `npm test` 3/3 pass; `npm run build` sukses (Vite 7.3.8, JS 305.33 kB / 87.08 kB gzip, CSS 45.75 kB / 16.44 kB gzip). Verifikasi `dist/`: `.htaccess` tersalin, 0 file `.env`, 0 sourcemap, 0 `service_role` (satu kecocokan `sb_secret` hanyalah kode deteksi prefix di supabase-js). `curl https://our-trip.mandiridev.my.id` gagal resolve (`curl: (6)`), jadi DNS/SSL dan perilaku Apache belum terverifikasi.
- Remaining issues / blockers: Pull di server dan uji browser belum dijalankan; DNS subdomain belum mengarah ke hosting pada saat pengujian. Konfirmasi email/reset password dengan akun nyata belum diuji setelah `detectSessionInUrl` diaktifkan. Site URL/Redirect URLs Supabase harus memuat `https://our-trip.mandiridev.my.id`. Migration remote masih belum terverifikasi.
- Next concrete action: Push ke `main`, lalu di server `cd ~/public_html/our-trip.mandiridev.my.id && git pull`; pastikan `mod_rewrite`/`AllowOverride` aktif dan SSL terbit, uji `curl -I`, login/registrasi, reset password, serta 403 untuk `/.git/config` dan `/.env.local`.

## Session log — 13 December 2026 / Polish UI/UX mobile-first
- Implemented / files: `src/styles.css` (font kontrol 16px, `text-size-adjust`, `touch-action`, tombol danger/ghost, pill aksi berwarna, titik+bar kategori, shimmer skeleton, bar progres atas, spinner, kebab trip, empty icon center); `index.html` (ikon di seluruh tombol, spinner simpan/hapus/auth, bar loading, date pill berikon, aksi kegiatan berwarna, chevron transaksi, kebab hapus trip); `src/main.js` (ikon Lucide baru, `categoryColor`, `canDeleteTrip`, `deleteTrip`, state `deletingId`/`removing`); `src/demo.js` dan `src/supabase.js` (`deleteTrip`; produksi memanggil RPC `delete_trip`).
- Decisions / deviations and reasons: Zoom dicegah lewat font kontrol 16px, bukan `user-scalable=no`, agar pinch-zoom tetap ada. Warna diperluas secara semantik (hijau utama, biru Maps, amber biaya, merah hapus) plus warna kategori; ini deviasi sadar dari catatan "satu warna aksen" di docs/03 karena permintaan pengguna, tetap dibatasi agar tidak ramai. Hapus trip hanya lewat kebab owner dengan `confirm()` (bukan ketik nama); nama trip dari data terkirim ke RPC sebagai `p_confirmation_name`, jadi validasi DB tetap berlaku. `dist/` dibangun ulang tetapi belum di-commit/push (pengguna yang push).
- Commands / actual test results: `npm test` 3/3 pass; `npm run build` sukses (Vite 7.3.8, JS 309.14 kB / 88.26 kB gzip, CSS 49.74 kB / 17.42 kB gzip); `dist/.htaccess` tetap tersalin. Playwright (Chromium) demo 320/375/390/430/768/1440: `scrollWidth == innerWidth` di semua ukuran, font input/select 16px, 0 placeholder `<i data-lucide>` tersisa di Overview/Itinerary/Budget/Checklist/sheet, 95 ikon SVG ter-render, tanpa console/page error. Alur hapus demo (kebab → dialog → empty state "Belum ada perjalanan") lulus; icon empty state terpusat dan ikon CTA kembali putih; warna bar kategori sesuai palet.
- Remaining issues / blockers: Hapus trip dan penyembunyian kebab untuk member belum diuji dengan akun Supabase nyata (RPC/RLS tetap penentu). Spinner/bar loading diverifikasi secara visual dan struktur, bukan timing di jaringan lambat. Screenshot 390/430/768/1440 hanya Budget; halaman lain diverifikasi overflow. `dist/` belum di-commit karena pengguna memilih push sendiri.
- Next concrete action: Review perubahan UI, jalankan uji akun nyata (owner vs member: kebab owner saja, delete cascade, penolakan member), lalu commit/push termasuk `dist/` hasil build agar deployment memakai versi terbaru.
