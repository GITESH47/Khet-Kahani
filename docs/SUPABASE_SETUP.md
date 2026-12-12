# Supabase setup

The local preview can run without Supabase credentials. Hosted registration, sign-in, database access, image storage and account erasure require an approved Supabase project and its configured Auth and Storage. No project credentials are configured in this checkout. For a backed preview, use an existing approved Supabase project or create one under the Free plan as described in [Deployment](DEPLOYMENT.md). No paid services are activated by this setup.

Copy the API URL and publishable key into `.env.local`. With the Supabase CLI installed and authenticated, run these commands from the working checkout. Run `supabase init` once if there is no local CLI configuration.

```sh
supabase init
supabase link --project-ref YOUR_PROJECT_REF
supabase db push --dry-run
supabase db push
```

Review the 19 migrations before confirming. They create the application tables, PostgreSQL search functions, private Storage buckets, access policies, password recovery and account-erasure controls. The location migration adds district foreign keys without retroactively validating pre-existing values. Follow [Locations](LOCATIONS.md) for canonical district names and reconcile any historical labels before validating those constraints.

Set the variable names from `.env.example` in the deployment secret manager. `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL` are public configuration. `SUPABASE_SECRET_KEY`, `MANDI_CLEANUP_SECRET`, `CAPTCHA_SECRET`, and `ACCOUNT_RECOVERY_SECRET` are server-only secrets. Use independent random secrets; do not commit values to Git. Keep `ACCOUNT_RECOVERY_SECRET` stable or previously issued recovery codes will stop working.

Use [Authentication](AUTHENTICATION.md) to configure password sign-in and provision administrators. Run the dashboard workflow on the intended project before previewing any real user data.

