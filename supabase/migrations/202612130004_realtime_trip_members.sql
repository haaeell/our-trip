-- Tambahkan tabel trips dan trip_members ke publikasi realtime agar perubahan
-- pengaturan trip, arsip/pemulihan, dan keanggotaan tersinkron antar anggota.
alter publication supabase_realtime add table public.trips, public.trip_members;
