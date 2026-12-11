# Khet Kahani

Khet Kahani is a Hindi-first agricultural information platform for Madhya Pradesh. Milestone 1 establishes the public shell, branding, localization and database foundation.

## Run locally

Use Node.js 22 or later and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Home, About and Contact are public. The shell works without Supabase credentials.

## Database and environment

Copy `.env.example` to `.env.local` and fill in the URL and publishable key for an existing Supabase project when available. Keep private keys out of the public configuration. Link the Supabase CLI to the intended project and run `supabase db push` to apply the tracked migration. The migration initializes trigram search support and a protected account-role table. OTP, account provisioning and feature-specific tables follow in their respective milestones.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Implementation plan

- [x] Foundation shell, English/Hindi messages, original branding, Supabase configuration and starter migration
- [ ] Authentication, account roles and dashboards
- [ ] Mandi photographs and retention
- [ ] Seed marketplace and grouped farmer search
- [ ] Shop catalogue and grouped shop search
- [ ] Location discovery, reviews, favourites and moderation
- [ ] Production validation and deployment documentation


See [the Milestone 1 test report](docs/TEST_REPORT.md) for results and verification limits.
