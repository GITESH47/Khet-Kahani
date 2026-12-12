# Deployment

## Local preview

Use Node.js 24.7 or later. Run `npm ci`, then `npm run dev -- --port 3000` for the offline development backend. Preview in Chrome at http://127.0.0.1:3000. See [Local setup](LOCAL_SETUP.md) for persistent local data and administrator password handling.

## First hosted database

In the Supabase dashboard, create a project in a Free organization. Review the plan and quota before creation. Select an appropriate region, keep the database password in a secret manager, and copy the project reference, HTTPS URL and publishable key. Link the CLI to that project. Run `supabase db push --dry-run`, review the ordered list and run `supabase db push`. Verify the new policies, storage buckets, and role isolation. [Supabase setup](SUPABASE_SETUP.md) · [Supabase pricing](https://supabase.com/pricing)

Configure password authentication, CAPTCHA, the recovery-code secret and the authorized administrator identities. Review [Authentication](AUTHENTICATION.md) and the variable names in `.env.example`. Keep all server-only keys out of `NEXT_PUBLIC_*` values. Do not enable any paid provider without separate approval.

## Application hosting

On an approved existing Node host, set production environment variables before `npm ci` and `npm run build`. For a single self-hosted deployment, run `npm run start -- --hostname 127.0.0.1 --port 3000` under a process supervisor. Terminate HTTPS at a reverse proxy and restrict the raw application port. Set `NEXT_PUBLIC_SITE_URL` to the approved origin. [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting)

Use an authorized daily scheduler such as Windows Task Scheduler on an existing always-on machine. Send HTTPS POST requests to `/api/maintenance/mandi` with the independent Bearer secret and retain the response status and cleanup logs. A single execution drains up to 100 queued files. Repeat on a trusted schedule if the queue exceeds that throughput. [Administrator guide](ADMIN_GUIDE.md)

Run the acceptance tests on a private staging deployment with the intended Auth, Storage and database configuration. Verify password sign-in, administrator password rotation, user data workflows and at least one full storage cleanup cycle before opening access. Review policy text and product-listing requirements for the intended launch.
