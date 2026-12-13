# Production performance audit

## Baseline

Measured against the public Vercel deployment on 12 December 2026. These are spot measurements from this environment, not field Core Web Vitals:

| Page/resource | Result |
| --- | --- |
| Home HTTP response, first request | 200; 3.61 s time to first byte, 3.90 s total; about 59 KB HTML |
| Home HTTP response, three subsequent requests | 1.37–1.76 s time to first byte; about 60 KB HTML |
| Admin entry | `/admin/login` returns 307 to the shared `/login?role=admin` form, which returns 200 |
| Fresh mobile browser run at 390 px | 554 ms TTFB, 2.57 s DOMContentLoaded, 22.1 s LCP/load; no failed requests or HTTP errors |
| Transferred JavaScript / CSS | 156.6 KB / 9.9 KB |
| Transferred fonts | 147.2 KB |
| Transferred images | 1.35 MB |

The home response was `private, no-cache, no-store` and `X-Vercel-Cache: MISS`. Its HTML includes locale and account state, so it must not be shared-cached publicly. The first request was much slower than subsequent requests, which is consistent with a cold start or cold data path; the available measurements do not isolate those two causes.

The largest image was the original 1,177,702-byte `public/branding/logo.png`, downloaded in full for a 48 px header logo. The hero JPEG was another 169,628 bytes. The original founder portraits were 34,497 and 169,837 bytes. In the browser run, the logo and hero transfers each took about 19 seconds; the run's LCP was 22.1 seconds. This identifies the oversized public images as the strongest directly measured asset issue. The JS bundle was not the largest transfer.

At the time of the performance baseline, the Supabase production migration history matched all 19 then-current migrations. The read-only Supabase performance advisor returned no findings. `pg_stat_statements` is not available in the project, so a top-query latency profile could not be collected. A later, function-only migration adds safe idempotent admin provisioning; it has not been applied to production from this checkout.

## Changes made

- Added local Sharp processing that writes content-hashed WebP derivatives to `public/optimized` and leaves all original logo and founder image files intact. The logo derivative is 12,218 bytes, founder 11,106 bytes, co-founder 13,094 bytes, and hero image 119,312 bytes. The originals remain available at their existing paths.
- Set one-year immutable caching only for the content-hashed public derivatives. User photos, mandi-photo routes, account data, and dynamic HTML do not receive public caching.
- Skipped the Supabase Auth `getUser()` request for requests that have no Supabase auth-token cookie. When such a cookie exists, `getUser()` remains the authorization check, so refresh and revocation behavior is retained.
- Switched active mandi-list reads to the public anon client; inactive mandi reads remain cookie-authenticated for administrator pages.
- Started the home page's independent current-day rate query in parallel with branding, mandi, seed, and shop queries instead of waiting for the mandi list first. The query is scoped to today and remains subject to public RLS policies.

The user-uploaded media routes remain unoptimized by Next's image endpoint; they carry access checks and should not be transformed into a publicly cached image response. The static derivatives are generated locally with the project's existing Sharp dependency; no hosted image service was added.

## Verification limits

The production timing figures above describe the deployment before these code changes. The new build still needs to be deployed before measuring its production LCP and TTFB. Local build and browser checks can verify output paths, caching headers, and behavior, but they cannot establish new Vercel network timings.
