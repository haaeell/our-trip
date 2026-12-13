# Technical architecture & setup

## Stack
HTML5, Tailwind CSS (production compiled, no CDN), Alpine.js, vanilla JavaScript ES modules, Supabase JS client, Lucide Icons, Plus Jakarta Sans, Vite as lightweight dev/build tool, Vercel static deployment. Chart.js optional; CSS bars sufficient for MVP. No additional backend server. Node/npm only for development/build. Choose compatible stable package versions, lock with package-lock.json and document Node version.

## Proposed file structure
```
our-trip/
  AGENTS.md
  PROMPT.md
  PROGRESS.md
  README.md
  docs/
  index.html
  package.json
  package-lock.json
  vite.config.js
  .env.example
  .gitignore
  src/
    main.js
    styles.css
    app.js
    router.js
    lib/supabase.js
    lib/format.js
    domain/budget.js
    domain/itinerary.js
    data/trip-repository.js
    data/demo-repository.js
    data/demo-data.js
    components/   # Alpine components only when useful
  supabase/
    migrations/
    tests/
  tests/
  public/
    icons/
```
Structure is guidance; avoid splitting tiny files or building a custom framework. Keep templates in semantic HTML, Alpine stores/data for state. Shared repository methods for trip/membership/categories/itinerary/expenses/checklists; demo and production share same interface. Domain calculation pure functions and unit tests. Hash router simple and supports back/forward. Explicit mode indicator for demo. Avoid loading all trips' private contents at once.

## Commands expected after implementation
`npm install`, `npm run dev`, `npm run build`, `npm run preview`, `npm test`. Use Node built-in test runner or lightweight Vitest if needed. Browser testing with existing tools or optional Playwright dev dependency; do not add complex CI as prerequisite.

## Supabase setup (manual owner action)
1. Create separate development project in Supabase dashboard. Record project URL and publishable key.
2. Create `.env.local` from `.env.example`:
```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
VITE_DEMO_MODE=false
```
Variables starting VITE_ are exposed to client bundle. No secret key in them. Gitignore `.env*` except `.env.example`. If missing config and demo not explicitly enabled, show setup message, not fake data.
3. Apply reviewed migration SQL to development project via Supabase SQL Editor or CLI. If CLI is available, maintain migration history consistently; local Supabase stack optional, requires Docker. Never auto-apply production migrations.
4. Enable email/password Auth, configure confirmation and reset flows. Register Site URL and allowed redirect URLs (local dev, production). Use exact allowed origins in production. Test confirmation/reset delivery; default email service may have limits, use configured SMTP if necessary. Do not bypass email verification just to fix testing.
5. Enable Postgres Changes publication on needed tables through migration; subscribe after auth. Verify two-account access and denied third account. Test direct API and SQL policies.
6. Vercel: import repo after user approval, framework preset Vite, build `npm run build`, output `dist`, set public env variables and production Auth redirect URLs. Hash navigation avoids rewrite requirement; test refresh and invite/auth callbacks. HTTPS required.

## PWA (after MVP)
Add manifest (name, short_name, start_url, scope, display standalone, theme/background colors), icons 192/512 and maskable, install instructions for iOS/Android. Service worker only if needed; cache static hashed assets/app shell, never authenticated API responses or user-specific HTML/data; invalidate caches on version update. Offline editing and offline private itinerary persistence explicitly out of scope; show connectivity state. Do not claim installability without testing on target browser.

## Security checklist
No hardcoded credentials. RLS, minimal grants, sanitized links, text binding, no untrusted HTML, no tokens in logs. Invite token in URL fragment preferred; remove after consuming and avoid external analytics/referrers. Configure CSP compatible with Alpine (consider Alpine CSP build and expressions restrictions; test, don't add unsafe-eval blindly). No external analytics. Auth session persistence per Supabase SDK, clear state on logout. Test authorization independent of frontend.

## Official references (verify when implementing)
- Tailwind Vite: https://tailwindcss.com/docs/installation/using-vite
- Alpine: https://alpinejs.dev/start-here
- Supabase API keys: https://supabase.com/docs/guides/getting-started/api-keys
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase Auth: https://supabase.com/docs/guides/auth
- Supabase Realtime: https://supabase.com/docs/guides/realtime/postgres-changes
- Codex workflow: https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex
