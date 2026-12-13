# Business logic — itinerary, budget, collaboration

## 1. Money rules
Rupiah integer, no float decimals. Zero budget allowed; no divide by zero. Expense amount positive (refunds and split bills outside MVP); estimate nonnegative; formatting `Intl.NumberFormat('id-ID', {style:'currency',currency:'IDR',maximumFractionDigits:0})`. Form nominal menampilkan `Rp` dan pemisah ribuan saat diketik, tetapi model data dan database tetap integer rupiah. Validate raw input, reject decimals/negative/unsafe integer, avoid silent rounding. Actual only from `expenses`; do not duplicate actual column in itinerary.

## 2. Formula contract
For a trip B = budget_total, E = sum estimated_cost of all itinerary rows (original/current plan, includes skipped for transparency), A = sum all expenses (linked and unlinked exactly once), L(i) = sum expenses linked to itinerary i.

- Total estimasi itinerary aktif = sum estimates of non-skipped rows; show if useful, distinguish from E.
- Sisa budget aktual = B − A.
- Remaining estimate R = sum max(estimated_cost(i) − L(i), 0) for status planned only. Done and skipped contribute 0 to R, but all existing actuals remain counted in A.
- Proyeksi total akhir P = A + R.
- Proyeksi sisa = B − P.
- Selisih estimasi vs aktual per kegiatan = estimated_cost − L(i); label sementara for planned; positive hemat, negative lebih biaya when done. Skipped can retain actual (e.g. nonrefundable tickets).
- Persentase terpakai = A / B × 100% if B>0; otherwise show 'Budget belum ditetapkan' and actual amount, no division. Visually cap bar 0–100% but label real percentage. Negative remaining displayed explicitly.
- Category actual = sum expense amount grouped by expense.category_id; category estimate = sum itinerary estimates grouped by itinerary.category_id; null estimate category shows 'Tanpa kategori'. Category progress is comparison, not a separate budget allocation in MVP.
- Daily itinerary estimate = estimates for activity_date (label if including skipped); daily actual spending = expenses by expense_date, not linked activity date. Actual per activity always based on link across dates. Pre-trip expenses shown in history, included in trip totals. Filters only change labeled scoped totals/list, not global budget.

### Worked example
Budget Rp3.000.000. Four itinerary activities: Kopi Klotok 100.000 done actual 85.000; Palagan 80.000 done actual 95.000; Ayam Artomoro 120.000 done actual 110.000; Ibarbo 200.000 planned actual 0. Unlinked parking 20.000.
E=500.000, A=310.000, R=200.000, P=510.000, sisa aktual=2.690.000, proyeksi sisa=2.490.000. If pay Ibarbo advance 50.000 linked while planned: A=360.000, R=150.000, P stays 510.000; never double count. If mark Ibarbo skipped, R=0, prior payment remains actual. If add another expense 3.000.000, budget goes negative, not capped at zero.

## 3. Activity and travel rules
States planned, done, skipped; manually set/revert. Mark done may have zero actual, and does not require expense. Mark skipped does not delete expense. UI derived time labels: upcoming, ongoing (start <= local time < end), elapsed for planned; not stored. Active trip date uses trip timezone, not device timezone. Next agenda: earliest planned with start >= now (or > now if ongoing displayed), sorted by date,start_time,id; ongoing earliest planned in current interval if multiple overlaps; elapsed planned shown separately and can still be marked done. Countdown calendar date diff, not floor milliseconds / 24h. Date fields YYYY-MM-DD as local dates, avoid `new Date('YYYY-MM-DD')` timezone pitfalls. Cross-midnight activity split into separate dates. Overlap warning within same date for non-skipped rows, allow override. Optional Maps link accept HTTPS safe URLs or build Google Maps search URL from location encoded; reject javascript/data URLs.

## 4. CRUD and validation
Trim title/name; require nonempty, sensible max lengths (title 120, notes 2000, display name 80 as initial defaults). Validate start < end, dates, status, numeric input, cross-trip links both client and DB. Expense linked optional; expense category required. Updating estimate does not change actual. Deleting an itinerary permanently deletes its linked expenses in the same transaction; unlinked expenses are unaffected and the confirmation must state the count and total deleted. Deleting a referenced category remains blocked until expenses/itineraries are changed. Whole-trip delete intentionally cascades with owner confirmation. Archive read-only. Use created_at/updated_at timestamps server-side. For destructive action show confirmation and clear error if dependency exists.

## 5. Concurrency and realtime
Supabase is source of truth. Subscribe scoped to current trip after Auth; fetch initial snapshot and refetch once subscribed to close gap. On relevant insert/update/delete event debounce refetch (prefer refetch instead of patching financial totals), and on reconnect, window focus, successful mutations. Use Postgres Changes for small MVP, verify delete delivery/filter limitations; if needed use unfiltered delete notification only for invalidation and discard payload, or periodic/focus/manual refetch (document limitations); never trust event for authorization or expose other trip content. No broad client cache across accounts. Cancel stale requests / use request generation so old trip responses cannot overwrite new trip. Cleanup channels on trip switch/logout. Member revocation must be checked by refetch and clear state when access lost. No claim of instant revocation of data already viewed.

Prevent duplicate submits by disabling button. Prefer optimistic version check using `updated_at` for edit/delete; if stale, reload and warn, do not silently overwrite. Check returned affected rows (RLS may return zero). Offline: show offline banner, disable writes when known offline, retain unsaved inputs in memory while page stays open; no offline queue in MVP. LocalStorage only non-sensitive preferences and Supabase-managed auth persistence, not trip data.
