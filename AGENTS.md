# AGENTS.md — Our Trip

## Misi
Bangun website travel planner personal yang mobile-first, modern, clean, dan nyaman dipakai saat liburan bersama. Prioritaskan UX dan kebenaran data daripada banyaknya fitur.

## Sumber kebenaran
Baca `README.md`, `PROMPT.md`, seluruh `docs/*.md` dan `PROGRESS.md` sebelum implementasi. PRD menentukan scope, UI-UX menentukan presentasi, DATABASE dan BUSINESS-LOGIC menentukan kontrak data. Jika ada konflik, catat dan selesaikan sesuai integritas data, keamanan dan tujuan produk; jangan diam-diam mengubah rumus. Instruksi eksplisit terbaru pengguna mengalahkan keputusan desain sementara dalam dokumen.

## Aturan teknis
- HTML semantik, JavaScript ES modules, Alpine.js, Tailwind CSS, Vite (vanilla), Supabase JS, Lucide, Plus Jakarta Sans. Chart.js hanya jika bermanfaat; tidak perlu donut chart. Tidak menggunakan React, Vue, Next.js, Laravel, Express, server khusus, ORM atau TypeScript sebagai prasyarat.
- UI bahasa Indonesia; kode/field bahasa Inggris. Format rupiah `Intl.NumberFormat('id-ID', ...)`, nominal integer rupiah; `bigint` di PostgreSQL, validasi safe integer pada JS. Timezone default Asia/Jakarta.
- Database Supabase adalah source of truth; jangan gunakan LocalStorage sebagai penyimpanan utama data trip. Demo hanya aktif secara eksplisit, tidak pernah fallback diam-diam saat production error.
- RLS di semua tabel aplikasi; akses hanya anggota trip, role owner/member. Browser hanya URL dan publishable key. Jangan pernah expose service-role/secret key, menyimpan kredensial dalam repo atau melemahkan RLS untuk meloloskan fitur. Gunakan migration SQL versioned. Perubahan destruktif atau migration production memerlukan persetujuan.
- Jangan membuat abstraksi berlebihan; pisahkan domain, data access dan UI secukupnya. Gunakan text binding aman (`x-text`), bukan HTML dari pengguna. Aksesibilitas, validasi, loading, empty, error dan retry harus ada.
- Seluruh layar mobile-first, tanpa horizontal scroll di 320px, bottom navigation dengan safe area, target sentuh 44px, form bottom sheet yang accessible. Desktop menyesuaikan, bukan layout admin.
- Jangan mengubah scope atau memasukkan fitur opsional sebelum MVP selesai. Jangan mengklaim berhasil menguji bila belum benar-benar dijalankan.

## Workflow agen
1. Inspeksi repo dan working tree; pertahankan file/perubahan pengguna.
2. Baca spesifikasi, buat rencana singkat sesuai tahap aktif, lalu implementasikan tanpa menunggu konfirmasi untuk pilihan rutin dan reversible.
3. Kerjakan satu milestone yang coherent; jalankan test/build relevan, inspeksi UI jika tersedia, perbaiki temuan.
4. Perbarui `PROGRESS.md` dengan perubahan, keputusan, command dan hasil test aktual, blocker serta next step. Jangan menandai selesai jika acceptance criteria belum terpenuhi.
5. Jika akses Supabase belum tersedia, lanjutkan UI/demo, migration dan test lokal yang tidak membutuhkan kredensial. Jelaskan cara konfigurasi; jangan berpura-pura database sudah terhubung.
6. Jangan commit, push, deploy, atau mengubah remote production tanpa permintaan/otorisasi pengguna. Jangan memulai perubahan besar di luar scope.
