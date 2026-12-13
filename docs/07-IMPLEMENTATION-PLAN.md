# Implementation plan — milestone based

Do not treat all milestones as already completed. Work in manageable sessions; keep PROGRESS.md current. Each milestone must be runnable and have measurable acceptance criteria. Core data and security before optional features.

| Milestone | Work | Done when |
|---|---|---|
| 1. UI foundation | Vite, Alpine, Tailwind, tokens, hash navigation, demo repository, Overview/Itinerary/Budget/Checklist, My Trips/Auth layouts, functional demo forms and pure domain logic | Demo runs, key flows work, mobile layouts checked if tools available, budget unit tests and build pass |
| 2. Supabase & Auth | Migration schema, RLS, RPC, .env.example, Auth/session, actual repository, development setup | Migration and security tests pass on available dev/local DB; Auth/session works with real accounts; no false fallback |
| 3. Core CRUD | Real trips, categories, itinerary, expenses, checklist, settings and reactivity | Data survives refresh and device change, formulas correct, error/validation/empty/loading states complete |
| 4. Collaboration | Invitation, membership, revoke/leave, realtime, reconnect and stale write protection | Two accounts can collaborate, outsider denied, revoke and resubscribe tested |
| 5. Polish & QA | Travel Mode on Overview, final summary, responsive/accessibility, security checks, performance, bug fixes | All MVP acceptance criteria verified, known limits documented, no dead controls |
| 6. Deployment & PWA | Production build, Vercel configuration, installability and smoke test | User-approved deployment, auth redirect works, two-device smoke test, PWA tested or explicitly deferred |

## Prompts for later sessions
### Continue next milestone
> Baca AGENTS.md, semua spesifikasi dan PROGRESS.md. Inspeksi kondisi repo saat ini dan hasil test sebelumnya. Lanjutkan milestone pertama yang belum selesai, jangan mengulang pekerjaan yang sudah valid. Implementasikan, jalankan test/build, perbaiki masalah, dan update PROGRESS.md. Jangan mengubah remote production tanpa izin.

### Review UI/UX
> Audit semua halaman mobile-first sesuai docs/03-UI-UX.md. Fokus keterbacaan, spacing, alignment, safe area, form keyboard, bottom navigation, state loading/empty/error, kontras dan touch target. Jalankan app dan periksa pada ukuran 320/375/390/430px serta desktop jika browser tersedia. Perbaiki UI tanpa mengubah business logic atau menambah scope. Catat apa yang benar-benar diverifikasi.

### Database/security review
> Audit migration, RLS, grants, SECURITY DEFINER, RPC, membership dan constraints sesuai docs/04-DATABASE.md. Uji sebagai anon, owner, member dan outsider, termasuk cross-trip FK, token undangan reuse/expired, archived trip, concurrent writes. Perbaiki kelemahan, jalankan test pada DB development yang diizinkan. Jangan disable RLS atau expose secret key. Catat blocker jika DB belum tersedia.

### Budget review
> Audit seluruh formula docs/05-BUSINESS-LOGIC.md dari DB hingga UI. Uji pembayaran sebagian, beberapa transaksi per kegiatan, unlinked expense, skipped/done, pre-trip payment, overbudget, zero budget, kategori dan filter. Pastikan actual tidak pernah dihitung dua kali. Perbaiki dan tambah regression test, tanpa mengubah aturan tanpa alasan terdokumentasi.

### Release review
> Baca PROGRESS.md dan docs/08-TESTING.md, verifikasi build, keamanan, auth, realtime dua akun dan responsive layout. Perbaiki masalah yang ditemukan, laporkan test yang belum dapat dijalankan, siapkan instruksi deployment. Jangan deploy atau push tanpa izin.
