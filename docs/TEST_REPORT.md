# Khet Kahani local verification

Provisioning fix verified 13 December 2026 on the C: working copy with Node.js 24.16.0, Next.js 16.4.6, and isolated local test data. Existing browser workflow results below were collected on 12 December. Tests do not access the personal local development database or a hosted Supabase project.

| Check | Result |
| --- | --- |
| ESLint | Passed |
| Strict TypeScript | Passed |
| Vitest | 82 passed across 16 files |
| Public UI and responsive Playwright suite | 21 passed against the production build |
| Local authentication and role workflow suite | 7 passed against the production build |
| Restart persistence workflow | 1 passed after starting a new server process with the same isolated database |
| Next.js production build | Passed with Webpack; all 30 generated pages completed |
| Admin prompt TTY check | Two-prompt Windows ConPTY smoke passed; dummy values were not echoed. A PowerShell 7 executable was unavailable for a host-specific run. |
| Split-CRLF prompt regression | Passed; a trailing LF from the password prompt is ignored by the confirmation prompt |
| Hosted admin migration | Idempotency and role-conflict tests passed in isolated PGlite |
| npm production dependency audit | Passed; 0 vulnerabilities reported |
| Original branding | Logo and both founder portraits have matching SHA-256 hashes against the read-only D: reference copy |

Browser coverage includes registration and CAPTCHA, login/logout and session refresh, farmer seed publishing and discovery, shop profile and product publishing, category and district search, uploaded image rendering, map availability, one-time recovery codes, self-deletion, admin password rotation and mandi-photo publishing, reauthenticated admin account deletion, protected routes, and data persistence after process restart. The public suite covers navigation, language switching, authentication entry points, marketplace and mandi discovery, contact links, original image loading, PWA assets, and viewport widths from 320px to 1440px.

Auth configuration unit tests cover current Supabase publishable/secret keys, legacy `anon`/`service_role` keys and common environment aliases, and verify that missing `CAPTCHA_SECRET` or `ACCOUNT_RECOVERY_SECRET` disables the relevant flows. A browser regression confirms missing hosted configuration is shown as unavailable instead of presenting active sign-in or registration forms.

The production browser workflows run with a temporary local Supabase-compatible Auth, PostgreSQL, and Storage test backend. This validates the app's local integration and permissions without creating hosted accounts or paid resources. No API keys, passwords, or local administrator credentials are stored in the report.

The hosted admin provisioning utility is dry-run by default. Its previous visible-prompt failure occurs before any Supabase request, so that execution could not create an Auth user or role. A read-only check on 12 December against the previously linked Supabase project found the then-current 19 migrations applied and neither expected administrator identity nor any admin role. No production accounts or records were created or modified by this task. See [Authentication](AUTHENTICATION.md) for safe recovery and retry steps.

The live site's mobile performance was also sampled before deployment of these changes. The rendered logo was 48×48 pixels but downloaded as a 1.18 MB PNG; a production derivative is now generated as a 12 KB WebP while preserving the original. The measured mobile page load was about 22 seconds on that sample, with large image downloads dominating. See [Performance](PERFORMANCE.md) for measurements and the limits of this spot check.

## Hosted acceptance limits

The earlier read-only Supabase check verified migration history and admin counts for its linked project; the failed prompt path itself made no request to Supabase. This checkout does not currently have a usable Supabase CLI package in its offline npm cache, and its linked project reference does not match the reference supplied in the failed command, so this turn did not query that target. The status of the new migration on that target is unverified. No Vercel project binding or app Supabase environment variables are present, so Vercel settings and runtime logs could not be inspected. Live hosted Sign Up/Sign In, hosted Auth policies, actual hosted Storage upload/deletion, scheduled retention, and the updated deployment have not been tested. Verify and apply all 20 migrations before using the documented safe provisioning utility. See [Supabase setup](SUPABASE_SETUP.md), [authentication](AUTHENTICATION.md), and [deployment](DEPLOYMENT.md).

No paid services were activated. Review dependency advisories again when dependencies change.
