# Supabase setup

The local preview can run without Supabase credentials. Hosted registration, sign-in, database access, image storage and account erasure require an approved Supabase project and its configured Auth and Storage. No project credentials are configured in this checkout. For a backed preview, use an existing approved Supabase project or create one under the Free plan as described in [Deployment](DEPLOYMENT.md). No paid services are activated by this setup.

Copy the API URL and publishable key into `.env.local`. With the Supabase CLI installed and authenticated, run these commands from the working checkout. This repository already contains its Supabase CLI configuration and migrations.

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push --dry-run --remote
supabase db push --remote
```

Review all 20 migrations before confirming. They create the application tables, PostgreSQL search functions, private Storage buckets, access policies, password recovery and account-erasure controls, and the idempotent hosted administrator finalizer. The location migration adds district foreign keys without retroactively validating pre-existing values. Follow [Locations](LOCATIONS.md) for canonical district names and reconcile any historical labels before validating those constraints.

Set the variable names from `.env.example` in the deployment secret manager. `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL` are public configuration. `SUPABASE_SECRET_KEY`, `MANDI_CLEANUP_SECRET`, `CAPTCHA_SECRET`, and `ACCOUNT_RECOVERY_SECRET` are server-only secrets. Use independent random secrets; do not commit values to Git. Keep `ACCOUNT_RECOVERY_SECRET` stable or previously issued recovery codes will stop working.

For Vercel, add these values under **Project Settings → Environment Variables** for each environment that should authenticate:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | HTTPS URL of the Supabase project |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Current publishable key (`sb_publishable_...`) |
| `SUPABASE_SECRET_KEY` | Current server-only secret key (`sb_secret_...`) |
| `CAPTCHA_SECRET` | Random server-only value of at least 32 characters; also salts login rate-limit hashes |
| `ACCOUNT_RECOVERY_SECRET` | Independent random server-only value of at least 32 characters; keep stable |

`MANDI_CLEANUP_SECRET` and `NEXT_PUBLIC_SITE_URL` are also needed for the maintenance endpoint and canonical metadata. The server accepts the common unprefixed `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` names and legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` names for compatibility. Prefer the current names and current key types. Never prefix a secret with `NEXT_PUBLIC_`.

Set variables in the Production environment and in Preview only when previews use a separate staging Supabase project. `NEXT_PUBLIC_*` values are captured when Next.js builds; set them before deploying or changing them, then create a new Vercel deployment. The non-prefixed server aliases are read at function runtime. Vercel does not apply environment-variable changes to an existing deployment.

Use [Authentication](AUTHENTICATION.md) to configure password sign-in and provision administrators. Run the dashboard workflow on the intended project before previewing any real user data.

