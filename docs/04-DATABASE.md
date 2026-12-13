# Database — Supabase PostgreSQL specification

Dokumen ini kontrak schema, bukan migration yang sudah dieksekusi. Codex membuat migration SQL versioned dan RLS test. Semua `id` UUID `gen_random_uuid()` kecuali composite key, timestamps `timestamptz default now()`, updated_at trigger. Foreign key `auth.users` untuk identitas; jangan expose auth.users. Semua nominal `bigint`, nonnegative kecuali expense >0; maksimum 9007199254740991 untuk keamanan JS. Batasi total kalkulasi juga dalam safe integer range atau gunakan BigInt untuk agregasi.

## Tabel
### trips
- id PK; owner_id UUID NOT NULL references auth.users ON DELETE RESTRICT; name text NOT NULL; destination text NOT NULL; start_date date; end_date date (NOT NULL); timezone text default 'Asia/Jakarta'; budget_total bigint NOT NULL default 0; archived_at timestamptz nullable; created_at, updated_at.
- CHECK start_date <= end_date, budget range, trimmed name/destination nonempty. Timezone valid IANA; validasi server. Tanggal trip dapat diubah hanya jika semua itinerary tetap dalam rentang.

### trip_members
- trip_id UUID FK trips ON DELETE CASCADE; user_id UUID FK auth.users ON DELETE RESTRICT; display_name text NOT NULL; role text CHECK IN ('owner','member'); created_at.
- PK (trip_id,user_id); unique partial index satu owner per trip. owner membership dan trips.owner_id konsisten lewat RPC, tidak boleh diubah langsung. Member leave/revoke via RPC; histori expense tidak bergantung pada membership.

### expense_categories
- id PK; trip_id FK trips CASCADE; name text; icon text nullable (allowlist); color text nullable (token allowlist); sort_order integer default 0; created_at, updated_at.
- UNIQUE(trip_id,id), unique index (trip_id,lower(btrim(name))); nonempty name. Default Transportasi, Makanan & Minuman, Penginapan, Wisata & Tiket, Oleh-oleh & Lainnya.

### itineraries
- id PK; trip_id FK trips CASCADE; category_id UUID nullable; activity_date date NOT NULL; start_time time NOT NULL; end_time time NOT NULL; title text NOT NULL; location_name text nullable; maps_url text nullable; notes text nullable; estimated_cost bigint default 0 NOT NULL; status text default 'planned' CHECK IN ('planned','done','skipped'); created_by UUID nullable FK auth.users ON DELETE SET NULL; created_at, updated_at.
- UNIQUE(trip_id,id); composite FK (trip_id,category_id) references expense_categories(trip_id,id) NO ACTION; same-trip category enforced; start_time < end_time (MVP: split overnight into two activities); date in trip range enforced server-side; estimated cost safe nonnegative. Index trip_id, activity_date, start_time.

### expenses
- id PK; trip_id FK trips CASCADE; itinerary_id UUID nullable; category_id UUID NOT NULL; title text NOT NULL; amount bigint NOT NULL >0; expense_date date NOT NULL; notes text nullable; created_by UUID nullable FK auth.users ON DELETE SET NULL; created_at, updated_at.
- composite FK (trip_id,itinerary_id) references itineraries(trip_id,id) ON DELETE CASCADE; composite FK (trip_id,category_id) references expense_categories(trip_id,id) NO ACTION. Same-trip links enforced DB. expense_date boleh sebelum/sesudah trip, untuk booking dan biaya susulan. Index trip_id,expense_date; index trip_id,itinerary_id; index trip_id,category_id. Deleting an itinerary permanently deletes its linked expenses in the same transaction; unlinked expenses stay. Direct category delete remains blocked while referenced. Whole-trip deletion cascades all content atomically.

### checklists
- id PK; trip_id FK trips CASCADE; title text NOT NULL; group_name text NOT NULL default 'Lainnya'; is_checked boolean NOT NULL default false; sort_order integer default 0; checked_at timestamptz nullable; checked_by UUID nullable FK auth.users ON DELETE SET NULL; created_at, updated_at.
- Server sets checked_at/by when toggled; clears when unchecked. Nonempty title/group. Index trip_id,group_name,sort_order.

### trip_invitations
- id PK; trip_id FK trips CASCADE; token_hash text UNIQUE NOT NULL; created_by UUID FK auth.users ON DELETE RESTRICT; expires_at timestamptz NOT NULL; used_at timestamptz nullable; used_by UUID nullable FK auth.users ON DELETE SET NULL; revoked_at timestamptz nullable; created_at.
- CSPRNG >=128-bit token, store only SHA-256 digest, expire default 48h (temporary decision). One-use, nonpublic, share raw link once. Token not logged or analytics. RPC owner lists metadata only, never raw token; no direct client access to table. Hash using supported pgcrypto function in correct schema; use restricted search_path and qualified identifiers.

## Security model
Enable RLS on every app table. Explicit privileges for authenticated role only as needed; anon has no private data or RPC. Member checks must use auth.uid() from session, not user_id supplied by browser. Helper functions `is_trip_member(trip_id)`, `is_trip_owner(trip_id)`, `can_edit_trip(trip_id)` (member and not archived) in private schema; SECURITY DEFINER only when needed to avoid recursive RLS, fixed search_path, schema-qualified references, restricted EXECUTE. Avoid exposing privileged helpers in API schema. Do not rely on user metadata for roles.

| Table | SELECT | INSERT/UPDATE/DELETE |
|---|---|---|
| trips | member | only owner via restricted RPC |
| trip_members | same-trip member | only controlled RPC (join/revoke/leave/create) |
| expense_categories | member | owner and active trip |
| itineraries, expenses, checklists | member | member and active trip |
| trip_invitations | none directly | controlled RPC owner/join only |

For update policies use both USING and WITH CHECK, plus prevent changing id, trip_id, created_by, created_at via column grants or immutable trigger; same-trip constraints remain enforced. created_by generated from auth.uid() on insert; never trust input. Restrict table grants, revoke function execute from PUBLIC, anon, and grant only necessary authenticated roles. Never expose service-role key. Archive locks writes to content; membership revoke/leave and owner restore/delete allowed. Test unauthorized users and anonymous access directly via API.

## RPCs / transactions
- `create_trip(name,destination,start_date,end_date,timezone,budget_total,display_name)` returns trip id; authenticated; atomically creates trip, owner membership, default categories.
- `update_trip(...)`, `archive_trip(id)`, `restore_trip(id)`, `delete_trip(id, confirmation_name)`: owner only; validate all fields and name, protect existing itinerary dates. For trip-date changes and itinerary writes, coordinate DB locking (e.g. trip row lock) to prevent race violating date range.
- `create_trip_invite(trip_id)` returns raw token once + expiry; owner active trip only; `list_trip_invites` metadata owner only; `revoke_trip_invite(id)` owner only.
- `join_trip(token,display_name)` requires auth; hash match, lock row, check expiry/revocation/unused/active trip, insert member and consume token atomically. Existing member should return already-member without consuming an unused invite. Do not return private trip data to unauthenticated users; reject non-member on invalid invite.
- `remove_trip_member(trip_id,user_id)` owner only, target must member not owner; `leave_trip(trip_id)` member only. Keep historical author fields. No transfer ownership in MVP.

Avoid RPC overloads with ambiguous parameters; choose consistent named arguments. SECURITY DEFINER functions must explicitly validate session, membership/owner, inputs, and limit effects to target trip. All migrations must include constraints/indexes, grants, triggers, policies, RPCs, and realtime publication for content tables where needed. Never apply to remote production automatically.
