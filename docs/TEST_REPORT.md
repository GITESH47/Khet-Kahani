# Milestone 1 test report

Verified on Windows on 1 December 2026 with Node.js 24.16.0, Next.js 16.4.6 and Microsoft Edge. Dependencies and generated output were kept on D: because the project drive ran out of space during installation.

| Check | Result |
| --- | --- |
| ESLint | Passed |
| Strict TypeScript | Passed |
| Vitest | 17 passed across 3 files |
| Playwright | 6 passed against the production server |
| Next.js production build | Passed |
| PostgreSQL foundation migration | Applied and tested in embedded PostgreSQL |
| Original logo and portraits | SHA-256 hashes matched the originals |

The browser tests covered public navigation, Hindi by default, English persistence and switching back to Hindi, original image loading, the Instagram link, and no horizontal overflow at 320, 375, 425 and 1440 pixels. The database tests exercised trigram support, role uniqueness, anonymous and authenticated access restrictions, and trusted provisioning permissions.

The hosted Supabase migration and connectivity are pending an existing project's configuration. No hosting, SMS provider, or paid service was activated, and no page performance benchmark was run.

