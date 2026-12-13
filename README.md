# Khet Kahani

Khet Kahani is a Hindi-first agricultural information platform for Madhya Pradesh. Visitors can browse mandi rate photographs, search for farmers and agriculture shops, view catalogues and contact sellers. Farmer, shopkeeper, and administrator workflows use Supabase Auth, PostgreSQL and private Storage buckets.

## Start locally

Use Node.js 24.7 or later for the local development backend. This checkout uses the npm lockfile. Run the following commands from the project directory.

```powershell
npm.cmd ci
npm.cmd run dev -- --port 3000
```

Open http://127.0.0.1:3000. Public pages, language switching, navigation, policies and the install manifest can be previewed with no backend credentials. The local development server includes a persistent database, password sign-in, and all role dashboards. Hosted mode uses a separately configured Supabase project. The displayed information comes from the connected database.

## Connect the backend

Copy `.env.example` to `.env.local` and set the URL and publishable key. Apply the tracked migrations in order using the Supabase CLI. See [Supabase setup](docs/SUPABASE_SETUP.md), [password and administrator setup](docs/AUTHENTICATION.md), and [deployment](docs/DEPLOYMENT.md).

| Setting | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase API endpoint |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public API key with database access controlled by RLS |
| `CAPTCHA_SECRET` | Private random key for challenge and rate-limit signing |
| `SUPABASE_SECRET_KEY` | Server-only account provisioning, login throttling, and maintenance key |
| `ACCOUNT_RECOVERY_SECRET` | Server-only HMAC key for one-time account recovery codes |
| `MANDI_CLEANUP_SECRET` | Server-only authorization secret for the scheduled retention endpoint |
| `NEXT_PUBLIC_SITE_URL` | Canonical HTTPS site origin for sitemap and robots |

## Verification

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
$env:PLAYWRIGHT_BROWSER_CHANNEL = 'msedge'
npm.cmd run test:e2e
```

To use the Playwright-managed Chromium instead, run `npx playwright install chromium` and leave `PLAYWRIGHT_BROWSER_CHANNEL` unset.

See [development progress](DEVELOPMENT_PROGRESS.md) and [test report](docs/TEST_REPORT.md) for the latest verified state and outstanding acceptance checks. The [farmer](docs/FARMER_GUIDE.md), [shopkeeper](docs/SHOPKEEPER_GUIDE.md), and [administrator](docs/ADMIN_GUIDE.md) guides describe the account flows.
