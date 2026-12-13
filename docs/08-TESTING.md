# Testing & release checklist

## Unit tests
- B=3.000.000; example in BUSINESS-LOGIC yields E=500.000, A=310.000, R=200.000, P=510.000, actual remaining=2.690.000, projected remaining=2.490.000.
- Add linked advance 50.000 on planned Ibarbo: A=360.000, R=150.000, P unchanged. Multiple expenses aggregated, over-estimate remaining floor 0. Done/skipped has zero future estimate but actual preserved. Unlink/edit/delete expense recalculates all totals once. Zero budget, zero expense, negative remaining and large safe integer handling. Reject decimal, negative, unsafe and nonnumeric amount.
- Daily actual by expense_date, itinerary estimate by activity_date; pre-trip expense included overall. Category totals match actual, filters do not mutate global summary.
- Trip countdown, date strip default, boundary start/end at timezone Asia/Jakarta even if device timezone differs. Overlap and invalid time range. Upcoming vs ongoing vs elapsed planned. All done/no checklist edge cases.

## Database & authorization tests
Use local Supabase or isolated development project, never production. Setup A owner of trip X, B member of X, C outsider/owner of Y, anon session. Use SDK/API with each JWT or pgTAP policy tests; service-role tests alone do not prove RLS.
- A/B can select X and its content; C/anon cannot select, insert, update, delete X content even with known IDs. B cannot change settings, membership roles or remove owner. A can manage only X.
- Reject insert/update with foreign category/itinerary from Y; reject changing trip_id/created_by. Reject invalid amounts, invalid dates, dates outside trip and start>=end. Reject owner leaving and duplicate membership.
- RPC create atomic with exactly one owner, default categories. Owner invite generated once, expires, revoked and consumed token rejected; concurrent token use allows at most one new member. Outsider cannot enumerate members/invites. Invite does not grant access before acceptance.
- Archived trip read-only, restore owner only. Deleting an itinerary cascades its linked expenses atomically while unlinked expenses and other trips stay intact; deleting a referenced category remains blocked. Whole trip deletion authorized and cascades without affecting another trip. Date changes reject orphaned activity dates; check concurrent changes.
- Membership revoke removes subsequent API access; realtime/focus refetch clears screen and logout clears state. Verify no accidental public table grants or privileged function execute.

## Browser / functional checks
- Register/login, confirmation where enabled, reset password, logout, restore session. Error states and setup when missing credentials. No private data flashed while Auth loads.
- Create and switch trips, activity CRUD, quick expense linked/unlinked, budget update, checklist toggle, archive/restore, member invite/revoke/leave.
- Two independent browsers/accounts on trip X: changes visible without manual refresh under normal connection; delete, reconnect and focus refetch verified. Trip switch during slow request does not leak old data. Simultaneous edits detect conflict or explicitly documented safe behavior.
- Network failure retains form, retry works, no duplicate records on rapid taps, offline indicator. No fake success. URL refresh and back/forward navigation, invalid/unauthorized trip routes.
- 320, 375, 390, 430, 768, 1440px; no whole-page horizontal overflow, no clipped currency, date strip scrolls, bottom nav and sheets safe-area, keyboard doesn't hide submit, focus trap/return, visible focus, contrast, screen reader labels, reduced motion. Inspect screenshots if possible.

## Release gates
- `npm test` and `npm run build` pass; record exact commands/result in PROGRESS.md.
- All required PRD features verified or remaining blocker explicitly listed. No demo data in production. .env.local not tracked, bundle checked for secret/service-role credentials. No open console errors, no dead interactive controls.
- DB migrations and RLS tests verified before deployment, project URL and publishable key set, production redirect URLs correct. Deployment requires approval. PWA only marked complete after target-browser install/smoke testing; offline editing not supported.
