# Pengingat push agenda

Pengingat dikirim untuk itinerary berstatus `planned` pada semua trip yang diikuti akun, 30 menit sebelum `activity_date + start_time` pada timezone trip. Tiap perangkat harus memberi izin secara terpisah lewat tombol **Aktifkan** di Overview. Kegiatan yang selesai/dilewati, trip arsip, dan anggota yang keluar/dicabut tidak menerima pengingat berikutnya. Jadwal yang baru dibuat ketika sisa waktunya kurang dari 30 menit tidak diberi pengingat terlambat. Cron per menit memberi akurasi sekitar satu menit; jendela toleransi 10 menit mengatasi cron yang terlambat. Pengiriman bisa tertunda oleh layanan push perangkat dan tidak dijamin tepat detik.

Web push saat PWA ditutup membutuhkan pengirim terjadwal. Service worker di `public/sw.js` hanya menerima, menampilkan, dan membuka notifikasi. Pengirim ada di Supabase Edge Function `send-reminders`; implementasi TypeScript ini hanya untuk runtime Edge Supabase. Frontend tetap HTML dan JavaScript. Kunci VAPID privat dan service-role key tidak pernah masuk bundle/browser/repo. Endpoint push hanya dapat dibaca pemilik akun lewat RLS; tabel pengiriman tidak dapat diakses klien. Isi notifikasi dapat terlihat di layar terkunci sesuai pengaturan perangkat.

## Konfigurasi development, sebelum production

1. Review dan terapkan migration `202612130003_push_reminders.sql` **hanya pada project development** setelah migration 001 dan 002. Jangan menjalankan migration production tanpa persetujuan. Uji owner, member, outsider, anon melalui API.
2. Buat sepasang kunci VAPID, misalnya `npx web-push@3.6.7 generate-vapid-keys`. Simpan private key di secrets Supabase Edge Function sebagai `VAPID_PRIVATE_KEY`, public key sebagai `VAPID_PUBLIC_KEY`, dan `VAPID_SUBJECT=mailto:alamat-anda@example.com`. Isi public key yang sama ke `.env.local`/environment build sebagai `VITE_VAPID_PUBLIC_KEY`. Nilai `VITE_` hanya untuk public key. Build ulang frontend.
3. Buat token acak panjang untuk `REMINDER_CRON_SECRET` dan simpan hanya di secrets Edge Function serta Supabase Vault. `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` harus tersedia sebagai environment Edge Function; jangan masukkan service-role key ke frontend, Git, atau SQL migration.
4. Deploy function `send-reminders` ke **development** setelah review. `supabase/config.toml` menonaktifkan verifikasi JWT hanya untuk function ini; function tetap menuntut header `Authorization: Bearer <REMINDER_CRON_SECRET>`.
5. Aktifkan `pg_cron` dan `pg_net` di project development. Buat secret Vault dengan nama `our_trip_reminder_cron_secret`, lalu jadwalkan pemanggilan tiap menit. Ganti `PROJECT` dengan project ref development; jangan menaruh token literal di SQL cron.

```sql
select cron.schedule(
  'our-trip-reminders', '* * * * *',
  $$select net.http_post(
    url := 'https://PROJECT.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'our_trip_reminder_cron_secret')
    ),
    body := '{}'::jsonb
  );$$
);
```

Untuk iPhone/iPad, pasang situs ke Home Screen, lalu buka dari ikon PWA dan ketuk **Aktifkan**. Browser/perangkat harus mendukung Push API dan HTTPS. Jika konfigurasi VAPID belum ada, tombol dinonaktifkan dengan alasan yang terlihat. Demo tidak mendaftarkan langganan push dan tidak mengirim notifikasi contoh seolah-olah pengingat sungguhan.

## Uji rilis

- Aktifkan notifikasi pada dua akun/perangkat, tutup PWA, buat agenda 35 menit mendatang, lalu periksa notifikasi sekitar 30 menit sebelum mulai dan tap untuk membuka itinerary.
- Pastikan hanya satu notifikasi per agenda per perangkat walau cron berulang; edit jadwal, ubah status done/skipped, arsip, revoke member, dan matikan notifikasi sebelum waktu pengiriman.
- Uji penolakan izin, endpoint kedaluwarsa, kegagalan kirim sementara, login akun lain pada perangkat sama, dan tidak adanya akses ke endpoint langganan user lain melalui API.
- Periksa log function dan cron di development. Ulangi smoke test sesudah deployment production yang disetujui.

Rujukan: [WebKit Web Push untuk Home Screen](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [Supabase scheduled Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions), dan [MDN showNotification](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification).
