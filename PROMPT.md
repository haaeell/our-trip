# Prompt utama Codex

Anda bertindak sebagai senior product designer, frontend engineer dan Supabase engineer. Saya ingin membangun **Our Trip**, website pribadi untuk rundown liburan, budgeting dan checklist yang dapat digunakan bersama pasangan/teman dari HP masing-masing. Fokus: mobile-first, modern, clean, rapi, cepat, mudah digunakan; bukan dashboard admin.

Baca `AGENTS.md`, `README.md`, seluruh dokumen `docs/01-PRD.md` sampai `docs/09-DEMO-DATA.md`, dan `PROGRESS.md` sebelum bekerja. Jadikan semua dokumen itu acuan implementasi, bukan sekadar inspirasi. Inspeksi kondisi folder terlebih dahulu. Gunakan stack HTML + Tailwind CSS + Alpine.js + Vite vanilla + Supabase JS, Lucide Icons, Plus Jakarta Sans; Chart.js jika memang dibutuhkan. Jangan menggunakan framework/server backend tambahan.

Kerjakan secara bertahap sesuai implementation plan. Mulai dari milestone 1 (fondasi project dan UI mobile dengan demo data) jika repo masih kosong. Buat UI yang benar-benar berfungsi untuk navigasi, form dan simulasi data, bukan hanya screenshot atau mockup statis. Prioritaskan tampilan Overview, Itinerary, Budget dan Checklist, lalu My Trips dan Auth sesuai flow. Jangan memakai LocalStorage untuk data trip production. Siapkan pemisahan data access sehingga data demo bisa diganti Supabase tanpa merombak UI. Untuk demo, gunakan data contoh yang ditandai jelas; jangan mengasumsikan contoh adalah rencana liburan final saya.

Jika milestone sebelumnya sudah selesai, lanjutkan milestone berikutnya berdasarkan `PROGRESS.md`. Buat migration, policy RLS, autentikasi dan kolaborasi sesuai spesifikasi ketika sampai tahapnya. Jangan meminta secret key; jika konfigurasi Supabase belum ada, buat `.env.example` dan instruksi setup, lalu lanjutkan bagian yang dapat dikerjakan lokal. Jangan menjalankan deployment atau migration remote tanpa izin.

Setiap tahap: buat rencana singkat, langsung implementasikan, jalankan test/build yang relevan dan perbaiki error. Jika ada browser tooling, periksa tampilan mobile 320/375/390/430 px dan desktop. Pastikan UI tidak overflow, nominal benar, navigasi nyaman, tidak ada tombol dummy, serta state loading/empty/error tersedia. Jangan mengklaim test yang belum dijalankan. Update `PROGRESS.md` setiap milestone.

Akhiri sesi dengan ringkasan apa yang sudah dibuat, file penting, perintah menjalankan aplikasi, hasil verifikasi, kendala aktual dan langkah berikutnya. Bila hanya dapat menyelesaikan sebagian milestone, catat dengan jujur. Untuk pilihan rutin, ambil keputusan sederhana dan dokumentasikan; tanyakan hanya jika ada keputusan produk yang benar-benar mengubah scope atau tindakan yang berisiko terhadap data/remote.

**Mulai sekarang:** baca semua dokumen, cek workspace, lalu implementasikan milestone pertama yang belum selesai. Jangan berhenti hanya dengan memberikan saran atau rencana.
