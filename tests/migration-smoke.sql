-- Run with psql -v ON_ERROR_STOP=1 after bootstrap and migration in a disposable local DB.
insert into auth.users(id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002'),
  ('00000000-0000-0000-0000-000000000003');
grant usage on schema public to authenticated, anon;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.create_trip('Jogja','Yogyakarta','2026-12-25','2026-12-27','Asia/Jakarta',3000000,'Saya') as trip_id \gset
select set_config('test.trip_id', :'trip_id', false);
do $$ begin
  if (select count(*) from public.expense_categories) <> 5 then raise exception 'Kategori default gagal'; end if;
  if (select count(*) from public.trip_members where role='owner') <> 1 then raise exception 'Owner gagal'; end if;
end $$;
select id as category_id from public.expense_categories where trip_id=:'trip_id' and name='Transportasi' \gset
insert into public.itineraries(trip_id,category_id,activity_date,start_time,end_time,title)
  values (:'trip_id', :'category_id','2026-12-25','09:00','10:00','Kereta') returning id as activity_id \gset
select set_config('test.activity_id', :'activity_id', false);
insert into public.expenses(trip_id,category_id,itinerary_id,expense_date,title,amount)
  values (:'trip_id', :'category_id', :'activity_id','2026-12-24','Tiket',100000);
do $$ begin
  if (select created_by from public.itineraries where id=current_setting('test.activity_id')::uuid)
      is distinct from auth.uid() then raise exception 'Penulis kegiatan tidak tercatat'; end if;
  begin
    update public.itineraries set trip_id=gen_random_uuid() where id=current_setting('test.activity_id')::uuid;
    raise exception 'trip_id kegiatan dapat diubah';
  exception when insufficient_privilege then null; when raise_exception then
    if sqlerrm='trip_id kegiatan dapat diubah' then raise; end if;
  end;
end $$;
do $$ begin
  begin
    perform public.update_trip(current_setting('test.trip_id')::uuid,'Jogja','Yogyakarta','2026-12-26','2026-12-27','Asia/Jakarta',3000000);
    raise exception 'Kegiatan keluar tanggal trip';
  exception when raise_exception then
    if sqlerrm <> 'Tanggal baru mengeluarkan kegiatan yang sudah ada' then raise; end if;
  end;
end $$;
insert into public.itineraries(trip_id,category_id,activity_date,start_time,end_time,title)
  values (:'trip_id', :'category_id','2026-12-25','13:00','14:00','Museum') returning id as cascade_activity_id \gset
select set_config('test.cascade_activity_id', :'cascade_activity_id', false);
insert into public.expenses(trip_id,category_id,itinerary_id,expense_date,title,amount)
  values (:'trip_id', :'category_id', :'cascade_activity_id','2026-12-25','Tiket museum',50000);
delete from public.itineraries where id=current_setting('test.cascade_activity_id')::uuid;
do $$ begin
  if exists(select 1 from public.expenses where itinerary_id=current_setting('test.cascade_activity_id')::uuid) then
    raise exception 'Pengeluaran terkait tidak ikut terhapus';
  end if;
  if not exists(select 1 from public.expenses where trip_id=current_setting('test.trip_id')::uuid and title='Tiket') then
    raise exception 'Pengeluaran tak terkait ikut terhapus';
  end if;
  if exists(select 1 from public.itineraries where id=current_setting('test.cascade_activity_id')::uuid) then
    raise exception 'Kegiatan gagal dihapus';
  end if;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$ begin
  if (select count(*) from public.trips) <> 0 then raise exception 'RLS trip bocor'; end if;
  if (select count(*) from public.trip_members) <> 0 then raise exception 'RLS anggota bocor'; end if;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select token from public.create_trip_invite(:'trip_id') \gset
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select public.join_trip(:'token','Teman') as joined_id \gset
do $$ begin
  if (select count(*) from public.trips) <> 1 then raise exception 'Anggota tidak bisa membaca trip'; end if;
  begin
    perform public.archive_trip(current_setting('test.trip_id')::uuid);
    raise exception 'Member bisa mengarsipkan trip';
  exception when raise_exception then
    if sqlerrm <> 'Akses ditolak' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
select set_config('test.invite_token', :'token', false);
do $$ begin
  begin
    perform public.join_trip(current_setting('test.invite_token'),'Luar');
    raise exception 'Token undangan dipakai ulang';
  exception when raise_exception then
    if sqlerrm <> 'Undangan kedaluwarsa atau tidak valid' then raise; end if;
  end;
end $$;
do $$ begin
  if (select count(*) from public.itineraries) <> 0 or (select count(*) from public.expenses) <> 0 then raise exception 'RLS konten bocor'; end if;
end $$;
do $$ begin
  begin
    insert into public.checklists(trip_id,title) values (current_setting('test.trip_id')::uuid,'Bocor');
    raise exception 'Outsider bisa menulis';
  exception when insufficient_privilege then null; when raise_exception then
    if sqlerrm = 'Outsider bisa menulis' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.archive_trip(:'trip_id');
do $$ begin
  begin
    insert into public.checklists(trip_id,title) values (current_setting('test.trip_id')::uuid,'Arsip');
    raise exception 'Trip arsip bisa diubah';
  exception when insufficient_privilege then null; when raise_exception then
    if sqlerrm = 'Trip arsip bisa diubah' then raise; end if;
  end;
end $$;
select public.restore_trip(:'trip_id');
select public.delete_trip(:'trip_id','Jogja');
do $$ begin
  if (select count(*) from public.trips) <> 0 or (select count(*) from public.expenses) <> 0 then raise exception 'Cascade hapus trip gagal'; end if;
end $$;
reset role;
set role anon;
do $$ begin
  begin
    perform 1 from public.trips;
    raise exception 'Anon bisa membaca trip';
  exception when insufficient_privilege then null; when raise_exception then
    if sqlerrm='Anon bisa membaca trip' then raise; end if;
  end;
  begin
    perform public.create_trip('Bocor','Bocor',current_date,current_date,'Asia/Jakarta',0,'Anon');
    raise exception 'Anon bisa membuat trip';
  exception when insufficient_privilege then null; when raise_exception then
    if sqlerrm='Anon bisa membuat trip' then raise; end if;
  end;
end $$;
reset role;
select 'Migration smoke OK: owner, member, outsider, archive, FK, cascade, one-use invite' as result;
