-- Review and run on a development project only. Never auto-apply to production.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  destination text not null check (char_length(btrim(destination)) between 1 and 120),
  start_date date not null,
  end_date date not null,
  timezone text not null default 'Asia/Jakarta',
  budget_total bigint not null default 0 check (budget_total between 0 and 9007199254740991),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trip_dates check (start_date <= end_date)
);

create table public.trip_members (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  role text not null check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (trip_id,user_id)
);
create unique index trip_one_owner on public.trip_members(trip_id) where role = 'owner';

create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  icon text,
  color text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id,id)
);
create unique index category_name_per_trip on public.expense_categories(trip_id,lower(btrim(name)));

create table public.itineraries (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  category_id uuid,
  activity_date date not null,
  start_time time not null,
  end_time time not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  location_name text,
  maps_url text,
  notes text check (char_length(notes) <= 2000),
  estimated_cost bigint not null default 0 check (estimated_cost between 0 and 9007199254740991),
  status text not null default 'planned' check (status in ('planned','done','skipped')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id,id),
  foreign key (trip_id,category_id) references public.expense_categories(trip_id,id) on delete no action deferrable initially immediate,
  constraint activity_time check (start_time < end_time),
  constraint maps_https check (maps_url is null or maps_url ~* '^https://[^[:space:]]+$')
);
create index itinerary_by_day on public.itineraries(trip_id,activity_date,start_time);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  itinerary_id uuid,
  category_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  amount bigint not null check (amount between 1 and 9007199254740991),
  expense_date date not null,
  notes text check (char_length(notes) <= 2000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (trip_id,itinerary_id) references public.itineraries(trip_id,id) on delete no action deferrable initially immediate,
  foreign key (trip_id,category_id) references public.expense_categories(trip_id,id) on delete no action deferrable initially immediate
);
create index expense_by_date on public.expenses(trip_id,expense_date);
create index expense_by_itinerary on public.expenses(trip_id,itinerary_id);
create index expense_by_category on public.expenses(trip_id,category_id);

create table public.checklists (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  group_name text not null default 'Lainnya' check (char_length(btrim(group_name)) between 1 and 80),
  is_checked boolean not null default false,
  sort_order integer not null default 0,
  checked_at timestamptz,
  checked_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index checklist_by_group on public.checklists(trip_id,group_name,sort_order);

create table public.trip_invitations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index invitation_by_trip on public.trip_invitations(trip_id);

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.expense_categories enable row level security;
alter table public.itineraries enable row level security;
alter table public.expenses enable row level security;
alter table public.checklists enable row level security;
alter table public.trip_invitations enable row level security;

create function private.is_member(p_trip uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.trip_members where trip_id = p_trip and user_id = (select auth.uid()))
$$;
create function private.is_owner(p_trip uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.trips where id = p_trip and owner_id = (select auth.uid()))
$$;
create function private.can_edit(p_trip uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.trip_members m join public.trips t on t.id = m.trip_id
    where t.id = p_trip and m.user_id = (select auth.uid()) and t.archived_at is null)
$$;
revoke all on function private.is_member(uuid), private.is_owner(uuid), private.can_edit(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_member(uuid), private.is_owner(uuid), private.can_edit(uuid) to authenticated;

create policy trip_read on public.trips for select to authenticated using (private.is_member(id));
create policy member_read on public.trip_members for select to authenticated using (private.is_member(trip_id));
create policy category_read on public.expense_categories for select to authenticated using (private.is_member(trip_id));
create policy category_add on public.expense_categories for insert to authenticated with check (private.is_owner(trip_id) and private.can_edit(trip_id));
create policy category_edit on public.expense_categories for update to authenticated using (private.is_owner(trip_id) and private.can_edit(trip_id)) with check (private.is_owner(trip_id) and private.can_edit(trip_id));
create policy category_remove on public.expense_categories for delete to authenticated using (private.is_owner(trip_id) and private.can_edit(trip_id));
create policy itinerary_read on public.itineraries for select to authenticated using (private.is_member(trip_id));
create policy itinerary_add on public.itineraries for insert to authenticated with check (private.can_edit(trip_id));
create policy itinerary_edit on public.itineraries for update to authenticated using (private.can_edit(trip_id)) with check (private.can_edit(trip_id));
create policy itinerary_remove on public.itineraries for delete to authenticated using (private.can_edit(trip_id));
create policy expense_read on public.expenses for select to authenticated using (private.is_member(trip_id));
create policy expense_add on public.expenses for insert to authenticated with check (private.can_edit(trip_id));
create policy expense_edit on public.expenses for update to authenticated using (private.can_edit(trip_id)) with check (private.can_edit(trip_id));
create policy expense_remove on public.expenses for delete to authenticated using (private.can_edit(trip_id));
create policy checklist_read on public.checklists for select to authenticated using (private.is_member(trip_id));
create policy checklist_add on public.checklists for insert to authenticated with check (private.can_edit(trip_id));
create policy checklist_edit on public.checklists for update to authenticated using (private.can_edit(trip_id)) with check (private.can_edit(trip_id));
create policy checklist_remove on public.checklists for delete to authenticated using (private.can_edit(trip_id));

revoke all on public.trips, public.trip_members, public.expense_categories, public.itineraries, public.expenses, public.checklists, public.trip_invitations from public, anon, authenticated;
grant select on public.trips, public.trip_members, public.expense_categories, public.itineraries, public.expenses, public.checklists to authenticated;
grant insert(trip_id,name,icon,color,sort_order), update(name,icon,color,sort_order), delete on public.expense_categories to authenticated;
grant insert(trip_id,category_id,activity_date,start_time,end_time,title,location_name,maps_url,notes,estimated_cost,status),
  update(category_id,activity_date,start_time,end_time,title,location_name,maps_url,notes,estimated_cost,status), delete on public.itineraries to authenticated;
grant insert(trip_id,itinerary_id,category_id,title,amount,expense_date,notes),
  update(itinerary_id,category_id,title,amount,expense_date,notes), delete on public.expenses to authenticated;
grant insert(trip_id,title,group_name,is_checked,sort_order),
  update(title,group_name,is_checked,sort_order), delete on public.checklists to authenticated;

create function private.touch_row() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create function private.activity_guard() returns trigger language plpgsql security definer set search_path = '' as $$
declare t public.trips%rowtype;
begin
  select * into t from public.trips where id = new.trip_id for share;
  if not found or t.archived_at is not null or new.activity_date < t.start_date or new.activity_date > t.end_date then
    raise exception 'Tanggal kegiatan harus berada dalam periode trip';
  end if;
  if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  return new;
end $$;
create function private.expense_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.trips where id = new.trip_id and archived_at is null for share;
  if not found then raise exception 'Trip tidak ditemukan atau diarsipkan'; end if;
  if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  return new;
end $$;
create function private.checklist_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.trips where id = new.trip_id and archived_at is null for share;
  if not found then raise exception 'Trip tidak ditemukan atau diarsipkan'; end if;
  if tg_op = 'INSERT' or new.is_checked is distinct from old.is_checked then
    new.checked_at := case when new.is_checked then now() else null end;
    new.checked_by := case when new.is_checked then auth.uid() else null end;
  end if;
  return new;
end $$;
create function private.category_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.trips where id = new.trip_id and archived_at is null for share;
  if not found then raise exception 'Trip tidak ditemukan atau diarsipkan'; end if;
  if new.icon is not null and new.icon not in ('car','utensils','bed','ticket','shopping-bag','wallet') then raise exception 'Ikon kategori tidak valid'; end if;
  if new.color is not null and new.color not in ('green','cream','blue','orange','gray') then raise exception 'Warna kategori tidak valid'; end if;
  return new;
end $$;
create trigger trips_touch before update on public.trips for each row execute function private.touch_row();
create trigger categories_touch before update on public.expense_categories for each row execute function private.touch_row();
create trigger itinerary_touch before update on public.itineraries for each row execute function private.touch_row();
create trigger expenses_touch before update on public.expenses for each row execute function private.touch_row();
create trigger checklist_touch before update on public.checklists for each row execute function private.touch_row();
create trigger itinerary_dates before insert or update on public.itineraries for each row execute function private.activity_guard();
create trigger expenses_author before insert on public.expenses for each row execute function private.expense_guard();
create trigger checklist_state before insert or update on public.checklists for each row execute function private.checklist_guard();
create trigger category_values before insert or update on public.expense_categories for each row execute function private.category_guard();

create function private.valid_timezone(p_zone text) returns boolean language sql stable set search_path = '' as $$
  select exists(select 1 from pg_catalog.pg_timezone_names where name = p_zone)
$$;
revoke all on function private.is_member(uuid), private.is_owner(uuid), private.can_edit(uuid), private.touch_row(),
  private.activity_guard(), private.expense_guard(), private.checklist_guard(), private.category_guard(), private.valid_timezone(text) from public, anon;

create function public.create_trip(p_name text,p_destination text,p_start_date date,p_end_date date,p_timezone text,p_budget_total bigint,p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Login diperlukan'; end if;
  if p_name is null or p_destination is null or p_display_name is null or p_start_date is null or p_end_date is null
    or p_timezone is null or not private.valid_timezone(p_timezone) then raise exception 'Data perjalanan tidak valid'; end if;
  insert into public.trips(owner_id,name,destination,start_date,end_date,timezone,budget_total)
    values(auth.uid(),btrim(p_name),btrim(p_destination),p_start_date,p_end_date,p_timezone,p_budget_total) returning id into v_id;
  insert into public.trip_members(trip_id,user_id,display_name,role) values(v_id,auth.uid(),btrim(p_display_name),'owner');
  insert into public.expense_categories(trip_id,name,sort_order) values
    (v_id,'Transportasi',0),(v_id,'Makanan & Minuman',1),(v_id,'Penginapan',2),(v_id,'Wisata & Tiket',3),(v_id,'Oleh-oleh & Lainnya',4);
  return v_id;
end $$;

create function public.update_trip(p_id uuid,p_name text,p_destination text,p_start_date date,p_end_date date,p_timezone text,p_budget_total bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_owner(p_id) then raise exception 'Akses ditolak'; end if;
  if p_name is null or p_destination is null or p_start_date is null or p_end_date is null or p_timezone is null
    or not private.valid_timezone(p_timezone) then raise exception 'Data perjalanan tidak valid'; end if;
  perform 1 from public.trips where id = p_id and archived_at is null for update;
  if not found then raise exception 'Trip arsip hanya bisa dipulihkan atau dihapus'; end if;
  if exists(select 1 from public.itineraries where trip_id = p_id and activity_date not between p_start_date and p_end_date) then
    raise exception 'Tanggal baru mengeluarkan kegiatan yang sudah ada';
  end if;
  update public.trips set name=btrim(p_name),destination=btrim(p_destination),start_date=p_start_date,end_date=p_end_date,timezone=p_timezone,budget_total=p_budget_total where id=p_id;
end $$;
create function public.archive_trip(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_owner(p_id) then raise exception 'Akses ditolak'; end if;
  update public.trips set archived_at=now() where id=p_id and archived_at is null;
end $$;
create function public.restore_trip(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_owner(p_id) then raise exception 'Akses ditolak'; end if;
  update public.trips set archived_at=null where id=p_id;
end $$;
create function public.delete_trip(p_id uuid,p_confirmation_name text) returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if auth.uid() is null or not private.is_owner(p_id) then raise exception 'Akses ditolak'; end if;
  select name into v_name from public.trips where id=p_id for update;
  if v_name is null or v_name is distinct from p_confirmation_name then raise exception 'Nama konfirmasi tidak cocok'; end if;
  -- FK antar konten NO ACTION didefer; seluruh baris terkait trip ikut dihapus atomik.
  set constraints all deferred;
  delete from public.trips where id=p_id;
end $$;

-- Token raw hanya dikeluarkan sekali; tabel undangan tak punya hak akses langsung.
create function public.create_trip_invite(p_trip_id uuid) returns table(token text,expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_owner(p_trip_id) or not private.can_edit(p_trip_id) then raise exception 'Akses ditolak'; end if;
  token := encode(extensions.gen_random_bytes(32),'hex');
  expires_at := now() + interval '48 hours';
  insert into public.trip_invitations(trip_id,token_hash,created_by,expires_at)
    values(p_trip_id,encode(extensions.digest(token,'sha256'),'hex'),auth.uid(),expires_at);
  return next;
end $$;
create function public.list_trip_invites(p_trip_id uuid)
returns table(id uuid,expires_at timestamptz,used_at timestamptz,revoked_at timestamptz,created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_owner(p_trip_id) then raise exception 'Akses ditolak'; end if;
  return query select i.id,i.expires_at,i.used_at,i.revoked_at,i.created_at from public.trip_invitations i where i.trip_id=p_trip_id;
end $$;
create function public.revoke_trip_invite(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.trip_invitations where id=p_id and private.is_owner(trip_id)) then raise exception 'Akses ditolak'; end if;
  update public.trip_invitations set revoked_at=now() where id=p_id and used_at is null and revoked_at is null;
end $$;
create function public.join_trip(p_token text,p_display_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_invite public.trip_invitations%rowtype;
begin
  if auth.uid() is null then raise exception 'Login diperlukan'; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_display_name is null or char_length(btrim(p_display_name)) not between 1 and 80 then raise exception 'Undangan tidak valid'; end if;
  select * into v_invite from public.trip_invitations where token_hash=encode(extensions.digest(p_token,'sha256'),'hex') for update;
  if not found or v_invite.expires_at <= now() or v_invite.revoked_at is not null or v_invite.used_at is not null
    or not exists(select 1 from public.trips where id=v_invite.trip_id and archived_at is null) then raise exception 'Undangan kedaluwarsa atau tidak valid'; end if;
  if exists(select 1 from public.trip_members where trip_id=v_invite.trip_id and user_id=auth.uid()) then return v_invite.trip_id; end if;
  insert into public.trip_members(trip_id,user_id,display_name,role) values(v_invite.trip_id,auth.uid(),btrim(p_display_name),'member');
  update public.trip_invitations set used_at=now(),used_by=auth.uid() where id=v_invite.id;
  return v_invite.trip_id;
end $$;
create function public.remove_trip_member(p_trip_id uuid,p_user_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_owner(p_trip_id) or p_user_id is null or p_user_id=auth.uid() then raise exception 'Akses ditolak'; end if;
  delete from public.trip_members where trip_id=p_trip_id and user_id=p_user_id and role='member';
end $$;
create function public.leave_trip(p_trip_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Login diperlukan'; end if;
  delete from public.trip_members where trip_id=p_trip_id and user_id=auth.uid() and role='member';
  if not found then raise exception 'Owner tidak dapat keluar dari trip'; end if;
end $$;

revoke all on function public.create_trip(text,text,date,date,text,bigint,text), public.update_trip(uuid,text,text,date,date,text,bigint),
  public.archive_trip(uuid), public.restore_trip(uuid), public.delete_trip(uuid,text), public.create_trip_invite(uuid),
  public.list_trip_invites(uuid), public.revoke_trip_invite(uuid), public.join_trip(text,text),
  public.remove_trip_member(uuid,uuid), public.leave_trip(uuid) from public, anon;
grant execute on function public.create_trip(text,text,date,date,text,bigint,text), public.update_trip(uuid,text,text,date,date,text,bigint),
  public.archive_trip(uuid), public.restore_trip(uuid), public.delete_trip(uuid,text), public.create_trip_invite(uuid),
  public.list_trip_invites(uuid), public.revoke_trip_invite(uuid), public.join_trip(text,text),
  public.remove_trip_member(uuid,uuid), public.leave_trip(uuid) to authenticated;

-- Realtime content only; no invitation tokens broadcast.
alter publication supabase_realtime add table public.itineraries, public.expenses, public.checklists, public.expense_categories;
