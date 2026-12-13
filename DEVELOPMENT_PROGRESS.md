# Development progress

## Working copy

The active project is `C:\Users\Admin\Desktop\Khet-Kahani`, on branch `codex/complete-platform-2026-12-11`. The D: copy was used for read-only comparison; it was not modified. The original `public/branding/logo.png`, `founder.jpeg`, and `co-founder.jpeg` are present and unchanged.

## Milestones

| Milestone | Status |
| --- | --- |
| 1. Foundation | Complete. Next.js and TypeScript project, Hindi and English shell, responsive navigation, original brand assets, public information pages, policies, SEO metadata, and installable web app are in place. |
| 2. Authentication | Complete locally. Farmer, shopkeeper, and admin share the login page. Registration uses password confirmation and arithmetic CAPTCHA. Local Auth provides persistent accounts, sessions, recovery codes, admin password rotation, and user initiated account deletion. |
| 3. Mandi Bhav | Complete locally. Admins manage mandi locations and daily rate photos; visitors can filter and browse current and previous rates. Retention and protected maintenance endpoint are implemented. |
| 4. Seed marketplace | Complete locally. Farmers manage profiles and seed listings with images, price, availability, and contact consent. Visitors search by crop, variety, and district. |
| 5. Agriculture shops | Complete locally. Shopkeepers manage a shop profile, image, location, and categorized products. Visitors search by medicine and district, then browse each shop's catalogue and contact details. |
| 6. Community and engagement | Complete locally. Reviews, private favourites, reports, view counts, and user settings are implemented with permission checks and throttling. |
| 7. Administration | Complete locally. Admin tools include moderation, account suspension and deletion, audit history, mandi management, and public contact and branding settings. |
| 8. Presentation | Complete locally. Mobile layouts, bilingual pages, upload handling, error states, local image assets, and PWA behavior are included. |
| 9. Hosted acceptance | Pending a configured Supabase staging project. The app and database migrations are ready for that environment; no hosted project was available or changed during this work. |

The migration chain currently contains 19 files. Database tables, authorization policies, and local integration fixtures are documented in [Database schema](docs/DATABASE_SCHEMA.md). Setup instructions are in [Local setup](docs/LOCAL_SETUP.md); deployment and hosted acceptance steps are in [Deployment](docs/DEPLOYMENT.md).

## Verification

The current C: working copy passed lint, strict TypeScript, the production build, 75 unit tests, 21 public UI and responsive browser tests, and eight isolated local authentication and persistence browser workflows. Production was checked read-only: all 19 migrations are applied, but no administrator identities or roles exist. The guarded hosted-admin provisioning tool is ready but has not been run against production. See [the test report](docs/TEST_REPORT.md) and [performance report](docs/PERFORMANCE.md) for scope and limits.

## Hosted acceptance still needed

The Supabase CLI is connected to production for read-only checks, but the Vercel project and app environment variables are not linked in this checkout. The production migration history is current; no administrator account is provisioned. Deploy the code, then an authorized operator must explicitly provision each admin through the guarded tool, rotate each initial password at first login, and verify hosted registration, recovery, object cleanup, and the maintenance schedule. These steps are described in [Supabase setup](docs/SUPABASE_SETUP.md), [Authentication](docs/AUTHENTICATION.md), and [Deployment](docs/DEPLOYMENT.md).

No paid services were activated. The local development backend and the browser-test databases are local-only; the test harness uses temporary isolated data and removes it after each run.
