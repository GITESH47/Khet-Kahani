# Password authentication

## Local mode

Run `npm run dev -- --port 3000` on Node.js 24.7 or newer. The development launcher starts a loopback service backed by persistent PGlite. It applies application migrations, runs marketplace queries under PostgreSQL roles and stores photos in the same database under storage policies. Argon2id hashes use independent random salts. The app uses its existing HTTP-only Supabase session integration with signed local access tokens and revocable, rotating refresh tokens. An independent server-only gateway key limits local API access to the application. Local mode is rejected in production.

Farmer and shopkeeper registration take a name, Indian mobile number, password, confirmation, policy acceptance and an expiring arithmetic CAPTCHA. The server accepts the signed challenge nonce once. A CAPTCHA is a bot check. The entered mobile number is an account identifier with no ownership verification, and the project does not send SMS OTPs. Canonical numbers share a uniqueness constraint across both marketplace roles.

After registration, the app displays a randomly generated recovery code once. It stores only an HMAC hash, and it accepts the code once to reset a farmer or shopkeeper password. Save the code privately. A signed-in user can replace a lost code from account settings after entering the current password. Keep `ACCOUNT_RECOVERY_SECRET` stable and private across restarts and deployments; changing it invalidates all saved recovery codes. Existing accounts without a code can generate one from settings while signed in.

## Local administrators

Visit http://127.0.0.1:3000/admin/login. Use `gitesh_admin` for GITESH MANGULLE or `ritesh_admin` for RITESH MANGULLE. Open `%LOCALAPPDATA%/KhetKahani/local-admin-credentials.json` privately for the two independent temporary passwords. Each user must set a new password and sign in again. A database policy grants administrative access only to sessions created after first-login rotation. Server restarts keep the new passwords and never reapply bootstrap passwords to existing accounts.

If a local account password is lost, a trusted local operator who can read the private backend keys can run `npm run recover:local -- <mobile-or-admin-username>` while the local server is running. The command generates a strong replacement password, revokes existing sessions and writes the replacement to a uniquely named file in the private application-data folder. The terminal shows only that path. The app does not accept a claimed phone number as proof of identity for recovery.

## Hosted configuration

Apply all 20 ordered migrations to the approved Supabase project. The newest migration adds a service-only, idempotent hosted admin finalizer; apply it before using the hosted provisioning command. Configure the HTTPS URL, publishable key, server-only secret key, `CAPTCHA_SECRET`, `ACCOUNT_RECOVERY_SECRET`, `MANDI_CLEANUP_SECRET`, and `NEXT_PUBLIC_SITE_URL` as documented in `.env.example`. Generate independent random values for all three secrets, keep them private, and keep the recovery secret stable. `CAPTCHA_SECRET` is required for both login rate limiting and registration CAPTCHA; `ACCOUNT_RECOVERY_SECRET` is additionally required for registration and account recovery. The app now reports auth as unavailable when these required server secrets are missing and logs only safe database error codes when auth migrations are missing.

Enable the Email provider for synthetic-alias password authentication. The app creates users through the Supabase Admin API with `email_confirm: true`, so users do not need an email callback or SMTP delivery. Disable public Auth signups so account creation goes through the app’s server action, service key, rate limiter and CAPTCHA. Disable the phone provider and remove any legacy OTP mappings. Keep the local gateway and its keys out of the hosting environment.

The app accepts the current `sb_publishable_...` / `sb_secret_...` keys and the older `anon` / `service_role` JWT keys under their standard environment variable names as a migration aid. Prefer current keys and rotate off legacy keys; keep every service key server-only.

For hosted administrators, use the explicit provisioning CLI after applying the newest migration. It accepts only `gitesh_admin` or `ritesh_admin`, requires the provided project reference to match the HTTPS Supabase URL, and defaults to a dry run. Preview first, then apply one identity at a time:

```sh
npm run provision:hosted-admin -- --project-ref YOUR_PROJECT_REF --admin-id gitesh_admin
npm run provision:hosted-admin -- --project-ref YOUR_PROJECT_REF --admin-id gitesh_admin --apply
```

Repeat with `ritesh_admin` only when that account is authorized. Apply mode requires an interactive terminal, a second typed project-reference confirmation, and hidden server-key and initial-password prompts. The password is not generated, printed, stored, or passed as a command-line argument. Supply `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the process environment, or enter them at the prompts; the server key is never sent to the browser. Existing identities are checked through a service-only database function. A confirmed admin identity is safely resumed or accepted as already provisioned; an existing password and `ready_at` rotation state are never overwritten. A conflicting role or unexpected identity stops without changing it. If the process stops after Auth creation, rerun the same command after applying the migration; it finalizes the role without changing the existing password. The command does not delete Auth users automatically.

The visible prompt uses Node's promise-based readline API, and secret prompts disable terminal echo and restore the console mode when complete. The hidden reader treats a carriage return and its following line feed as one Enter key even when Windows delivers them in separate input events. Failures report a safe stage label and never print unexpected exception contents. Run apply mode directly in Windows PowerShell 7 or another interactive terminal. If the terminal reports that it cannot enter raw mode, stop and use an interactive Windows Terminal session; do not put a server key or password in command arguments or environment logs.

Deliver the chosen initial password to the administrator through a private channel. Administrators do not receive a farmer/shopkeeper recovery code; an authorized operator must verify their identity and recover their account through the hosting provider's protected administrative process. Do not migrate an old account to a new claimant based on a matching phone number.

Use `npm run dev:hosted` when developing against your separately configured Supabase project. Use `npm run build` and `npm start` with the approved production environment. [Supabase password authentication](https://supabase.com/docs/guides/auth/passwords) · [Supabase sessions](https://supabase.com/docs/guides/auth/sessions)
