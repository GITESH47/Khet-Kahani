# Khet Kahani local verification

Verified 12 December 2026 on the C: working copy with Node.js 24.16.0, Next.js 16.4.6, Microsoft Edge, and the isolated local database backend. The suite uses temporary data; it does not access the personal local development database or a hosted Supabase project.

| Check | Result |
| --- | --- |
| ESLint | Passed |
| Strict TypeScript | Passed |
| Vitest | 69 passed across 15 files |
| Public UI and responsive Playwright suite | 21 passed against the production build |
| Local authentication and role workflow suite | 7 passed against the production build |
| Restart persistence workflow | 1 passed after starting a new server process with the same isolated database |
| Next.js production build | Passed; all 30 generated pages completed |
| SQL migrations | All 19 applied in the isolated local integration backend |
| npm production dependency audit | Passed; 0 vulnerabilities reported |
| Original branding | Logo and both founder portraits have matching SHA-256 hashes against the read-only D: reference copy |

Browser coverage includes registration and CAPTCHA, login/logout and session refresh, farmer seed publishing and discovery, shop profile and product publishing, category and district search, uploaded image rendering, map availability, one-time recovery codes, self-deletion, admin password rotation and mandi-photo publishing, reauthenticated admin account deletion, protected routes, and data persistence after process restart. The public suite covers navigation, language switching, authentication entry points, marketplace and mandi discovery, contact links, original image loading, PWA assets, and viewport widths from 320px to 1440px.

Auth configuration unit tests cover current Supabase publishable/secret keys, legacy `anon`/`service_role` keys and common environment aliases, and verify that missing `CAPTCHA_SECRET` or `ACCOUNT_RECOVERY_SECRET` disables the relevant flows. A browser regression confirms missing hosted configuration is shown as unavailable instead of presenting active sign-in or registration forms.

The production browser workflows run with a temporary local Supabase-compatible Auth, PostgreSQL, and Storage test backend. This validates the app's local integration and permissions without creating hosted accounts or paid resources. No API keys, passwords, or local administrator credentials are stored in the report.

## Hosted acceptance limits

No hosted Supabase URL or keys were configured in this checkout, and no Vercel project was linked, so the deployed project's environment variables, remote migration state, and runtime logs could not be inspected. Remote migrations, hosted Auth policies, actual hosted Storage upload/deletion, scheduled retention, and production deployment have not been tested. Apply and verify the migrations in an approved staging project before release. See [Supabase setup](SUPABASE_SETUP.md), [authentication](AUTHENTICATION.md), and [deployment](DEPLOYMENT.md).

No paid services were activated. Review dependency advisories again when dependencies change.
