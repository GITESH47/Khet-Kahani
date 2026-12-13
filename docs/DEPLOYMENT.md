# Deployment

## Local preview

Use Node.js 24.7 or later. Run `npm ci`, then `npm run dev -- --port 3000` for the offline development backend. Preview in Chrome at http://127.0.0.1:3000. See [Local setup](LOCAL_SETUP.md) for persistent local data and administrator password handling.

## First hosted database

In the Supabase dashboard, create a project in a Free organization. Review the plan and quota before creation. Select an appropriate region, keep the database password in a secret manager, and copy the project reference, HTTPS URL and publishable key. Link the CLI to that project. Run `supabase db push --dry-run --remote`, review the ordered list and run `supabase db push --remote`. Verify the new policies, storage buckets, and role isolation. [Supabase setup](SUPABASE_SETUP.md) · [Supabase pricing](https://supabase.com/pricing)

Configure password authentication, CAPTCHA, the recovery-code secret and the authorized administrator identities. Review [Authentication](AUTHENTICATION.md) and the variable names in `.env.example`. Keep all server-only keys out of `NEXT_PUBLIC_*` values. Do not enable any paid provider without separate approval.

Provision each hosted administrator through the explicit dry-run-first command in [Authentication](AUTHENTICATION.md). It requires an interactive project confirmation and hidden password prompts; no admin account is created by deployment or registration.

## Application hosting

### Vercel

No Vercel project is linked in this checkout, and its deployment environment cannot be inspected from the repository. In the Vercel project connected to this GitHub repository:

1. Set the Node.js version to 24.x. Keep the standard Next.js framework preset, install command `npm ci`, and build command `npm run build`; no custom `vercel.json` is required.
2. Add the five authentication variables in [Supabase setup](SUPABASE_SETUP.md) to **Production**. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` before the build. Keep `SUPABASE_SECRET_KEY`, `CAPTCHA_SECRET`, and `ACCOUNT_RECOVERY_SECRET` server-only. Add `NEXT_PUBLIC_SITE_URL` and `MANDI_CLEANUP_SECRET` for their respective features.
3. Apply and verify all 20 Supabase migrations with the CLI commands in [Supabase setup](SUPABASE_SETUP.md), including the newest idempotent admin-provisioning migration before creating or resuming an administrator. Enable Supabase Email/password authentication and disable public Supabase signups; Khet Kahani creates confirmed synthetic-email accounts through its protected server action.
4. Deploy a new Production build after saving the environment variables. Existing Vercel deployments do not pick up changed variables. Use a separate Supabase staging project for Preview deployments.
5. On staging, register and sign in with a farmer and shopkeeper account, verify the role-specific dashboard/profile onboarding, reload to confirm the session cookie persists, and test logout and a protected route before promoting the release.

The app also reads common legacy Supabase key variable names for compatibility, but deployments should move to the current publishable and secret key types. No secret key belongs in a `NEXT_PUBLIC_*` variable. [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables) · [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables)

### Other Node hosts

Set production environment variables before `npm ci` and `npm run build`. For a single self-hosted deployment, run `npm run start -- --hostname 127.0.0.1 --port 3000` under a process supervisor. Terminate HTTPS at a reverse proxy and restrict the raw application port. Set `NEXT_PUBLIC_SITE_URL` to the approved origin. [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting)

Use an authorized daily scheduler such as Windows Task Scheduler on an existing always-on machine. Send HTTPS POST requests to `/api/maintenance/mandi` with the independent Bearer secret and retain the response status and cleanup logs. A single execution drains up to 100 queued files. Repeat on a trusted schedule if the queue exceeds that throughput. [Administrator guide](ADMIN_GUIDE.md)

Run the acceptance tests on a private staging deployment with the intended Auth, Storage and database configuration. Verify password sign-in, administrator password rotation, user data workflows and at least one full storage cleanup cycle before opening access. Review policy text and product-listing requirements for the intended launch.
