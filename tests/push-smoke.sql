-- Isolated local PostgreSQL check. Apply after all three migrations on a fresh DB.
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000011'),('00000000-0000-0000-0000-000000000012');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';
select public.create_trip('Uji reminder','Jakarta',((now() at time zone 'Asia/Jakarta') + interval '29 minutes')::date,
  ((now() at time zone 'Asia/Jakarta') + interval '29 minutes')::date,'Asia/Jakarta',100000,'Pemilik') as trip_id \gset
select id as category_id from public.expense_categories where trip_id = :'trip_id' limit 1 \gset
insert into public.itineraries(trip_id,category_id,activity_date,start_time,end_time,title)
values (:'trip_id',:'category_id',((now() at time zone 'Asia/Jakarta') + interval '29 minutes')::date,
  ((now() at time zone 'Asia/Jakarta') + interval '29 minutes')::time,
  '23:59:59','Agenda segera');
insert into public.push_subscriptions(user_id,endpoint,p256dh,auth_key)
values ('00000000-0000-0000-0000-000000000011','https://push.example.test/owner',repeat('a',60),repeat('b',24));
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000012';
do $$ begin
  if (select count(*) from public.push_subscriptions) <> 0 then raise exception 'Langganan user lain bocor'; end if;
  begin
    insert into public.push_subscriptions(user_id,endpoint,p256dh,auth_key)
      values ('00000000-0000-0000-0000-000000000011','https://push.example.test/spoof',repeat('a',60),repeat('b',24));
    raise exception 'User dapat mendaftarkan perangkat untuk akun lain';
  exception when insufficient_privilege then null; when raise_exception then
    if sqlerrm = 'User dapat mendaftarkan perangkat untuk akun lain' then raise; end if;
  end;
  begin
    perform public.claim_due_reminders();
    raise exception 'Member dapat mengklaim reminder';
  exception when insufficient_privilege then null; when raise_exception then
    if sqlerrm = 'Member dapat mengklaim reminder' then raise; end if;
  end;
end $$;
reset role;
set role service_role;
do $$ begin
  if (select count(*) from public.claim_due_reminders()) <> 1 then raise exception 'Reminder tidak diklaim'; end if;
  if (select count(*) from public.claim_due_reminders()) <> 0 then raise exception 'Reminder terklaim dua kali'; end if;
  update public.reminder_deliveries set status='sent',sent_at=now();
  if (select count(*) from public.claim_due_reminders()) <> 0 then raise exception 'Reminder terkirim dua kali'; end if;
end $$;
reset role;
select 'Push reminder smoke OK' as result;
