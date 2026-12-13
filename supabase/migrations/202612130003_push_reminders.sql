-- Development migration. Review before applying remotely; never run on production automatically.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint ~* '^https://[^[:space:]]+$' and char_length(endpoint) <= 2048),
  p256dh text not null check (char_length(p256dh) between 40 and 200),
  auth_key text not null check (char_length(auth_key) between 16 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
create policy push_own_read on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy push_own_insert on public.push_subscriptions for insert to authenticated with check (user_id = (select auth.uid()));
create policy push_own_update on public.push_subscriptions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy push_own_delete on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant insert(user_id,endpoint,p256dh,auth_key), update(p256dh,auth_key) on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;
create trigger push_subscriptions_touch before update on public.push_subscriptions for each row execute function private.touch_row();

create table public.reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  scheduled_start timestamptz not null,
  due_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  attempts integer not null default 0 check (attempts between 0 and 3),
  next_attempt_at timestamptz,
  claimed_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  constraint reminder_once unique(subscription_id,itinerary_id,scheduled_start)
);
create index reminder_deliveries_due on public.reminder_deliveries(status,due_at,next_attempt_at);
alter table public.reminder_deliveries enable row level security;
revoke all on public.reminder_deliveries from public, anon, authenticated;
grant select, insert, update, delete on public.reminder_deliveries to service_role;

create function public.claim_due_reminders()
returns table(delivery_id uuid, subscription_id uuid, endpoint text, p256dh text, auth_key text,
  itinerary_id uuid, trip_id uuid, title text, activity_date date, start_time time)
language plpgsql security definer set search_path = '' as $$
begin
  -- New due reminders. A 10-minute grace window tolerates a delayed minute cron.
  insert into public.reminder_deliveries(subscription_id,itinerary_id,scheduled_start,due_at)
  select s.id, i.id, (i.activity_date + i.start_time) at time zone t.timezone,
    ((i.activity_date + i.start_time) at time zone t.timezone) - interval '30 minutes'
  from public.itineraries i
  join public.trips t on t.id = i.trip_id
  join public.trip_members m on m.trip_id = t.id
  join public.push_subscriptions s on s.user_id = m.user_id
  where i.status = 'planned' and t.archived_at is null
    and ((i.activity_date + i.start_time) at time zone t.timezone) - interval '30 minutes' <= now()
    and ((i.activity_date + i.start_time) at time zone t.timezone) - interval '30 minutes' > now() - interval '10 minutes'
    and ((i.activity_date + i.start_time) at time zone t.timezone) > now()
  on conflict on constraint reminder_once do nothing;

  return query
  with ready as (
    select d.id from public.reminder_deliveries d
    join public.push_subscriptions s on s.id = d.subscription_id
    join public.itineraries i on i.id = d.itinerary_id
    join public.trips t on t.id = i.trip_id
    join public.trip_members m on m.trip_id = t.id and m.user_id = s.user_id
    where i.status = 'planned' and t.archived_at is null
      and d.scheduled_start = (i.activity_date + i.start_time) at time zone t.timezone
      and d.scheduled_start > now() and d.due_at <= now() and d.attempts < 3
      and (d.status = 'pending' or (d.status = 'failed' and d.next_attempt_at <= now())
        or (d.status = 'sending' and d.claimed_at < now() - interval '2 minutes'))
    order by d.due_at, d.id
    limit 100 for update of d skip locked
  ), claimed as (
    update public.reminder_deliveries d
      set status = 'sending', claimed_at = now(), attempts = d.attempts + 1
    from ready where d.id = ready.id returning d.*
  )
  select d.id, s.id, s.endpoint, s.p256dh, s.auth_key, i.id, i.trip_id, i.title, i.activity_date, i.start_time
  from claimed d
  join public.push_subscriptions s on s.id = d.subscription_id
  join public.itineraries i on i.id = d.itinerary_id;
end $$;
revoke all on function public.claim_due_reminders() from public, anon, authenticated;
grant execute on function public.claim_due_reminders() to service_role;
