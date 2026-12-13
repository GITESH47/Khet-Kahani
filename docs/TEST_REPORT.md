# Khet Kahani local verification

Verified 12 December 2026 on the C: working copy with Node.js 24.16.0, Next.js 16.4.6, Microsoft Edge, and the isolated local database backend. The suite uses temporary data; it does not access the personal local development database or a hosted Supabase project.

| Check | Result |
| --- | --- |
| ESLint | Passed |
| Strict TypeScript | Passed |
| Vitest | 75 passed across 16 files |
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

The hosted admin provisioning utility is dry-run by default and was tested without applying changes. Production was inspected read-only: all 19 local migrations match the remote migration history, but neither expected administrator Auth identity nor any administrator role is present. No production accounts or records were created or modified. See [Authentication](AUTHENTICATION.md) for the explicit provisioning procedure.

The live site's mobile performance was also sampled before deployment of these changes. The rendered logo was 48×48 pixels but downloaded as a 1.18 MB PNG; a production derivative is now generated as a 12 KB WebP while preserving the original. The measured mobile page load was about 22 seconds on that sample, with large image downloads dominating. See [Performance](PERFORMANCE.md) for measurements and the limits of this spot check.

## Hosted acceptance limits

The Supabase CLI is linked and authenticated in this environment, so the remote migration history and administrator identity/role counts were inspected read-only. All 19 migrations are applied. No Vercel project binding or app Supabase environment variables are present in this checkout, so Vercel environment settings and runtime logs could not be inspected. Live hosted Sign Up/Sign In, hosted Auth policies, actual hosted Storage upload/deletion, scheduled retention, and the updated deployment have not been tested. The production admin identities are absent; use the documented provisioning utility only after deployment and with an operator supplied project reference, secret key, and initial passwords. See [Supabase setup](SUPABASE_SETUP.md), [authentication](AUTHENTICATION.md), and [deployment](DEPLOYMENT.md).

No paid services were activated. Review dependency advisories again when dependencies change.
