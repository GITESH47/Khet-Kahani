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

## Cross-platform installation and performance pass (14 December 2026)

### Findings and changes

- The shared header and mobile menu already use Next.js `Link`, so ordinary navigation is client-side. I found no active `window.location` reload in those menus. A nearby-shop helper did use `window.location.assign`, but it currently has no call sites; it now uses `router.push` if it is used later.
- The home route waited for locale/contact reads before it started independent Supabase reads. The root layout also waited for locale before starting account/contact reads. These independent operations now start together. The admin dashboard starts branding/contact reads with its other dashboard reads, while its authorization check still completes first.
- `readAccount` and `readContacts` already use React request caching. No duplicate active homepage calls were identified. The marketplace rating summary needs the search results' IDs, and the mandi rate list needs the selected mandi IDs, so those dependencies remain sequential.
- Several dynamic routes lacked a route loading boundary. Added immediate bilingual skeletons to mandi, dashboard, seed/shop profiles, and search routes. The shared skeleton no longer waits for another cookie read before showing. Existing list/detail loaders remain in place.
- The existing `/service-worker.js`, `/manifest.webmanifest`, branded manifest icons, name, scope, and standalone behavior remain the PWA source of truth. No second worker or manifest was added. iOS now receives Apple metadata and an install button with a four-step Safari guide; Android still uses `beforeinstallprompt`.
- The existing map already imports Leaflet only after the visitor opens it, and the optimized image derivatives were already in use. Those paths were retained. Supabase credentials, RLS, authentication checks, and database policies were not changed.

### Local browser measurements

Measured with the same Edge/Playwright script at `1280×800` against local production builds. These are lab measurements without production Supabase connectivity and are not field Core Web Vitals. The baseline is one pre-change sample; after values are three repeated runs. Server and data cache state varied, so small differences cannot be attributed to the code with confidence.

| Metric | Pre-change sample | After samples |
| --- | ---: | ---: |
| LCP | 860 ms | 840 ms, 940 ms, 1,340 ms; median 940 ms |
| INP | Not measured as a field percentile | Not available from this lab run; only individual event timings were observed |
| TTFB | 86 ms | 79 ms, 178 ms, 652 ms; median 178 ms |
| CLS | 0.001 | 0.001 in all samples |
| Header click to About | 365 ms | 244 ms, 336 ms, 342 ms; median 336 ms |
| Full document loads across that click | 1 | 1 (the click remained a soft navigation) |
| Transferred JavaScript | 151,196 bytes | 152,769 bytes (+1,573 bytes, about 1.0%) |
| Transferred CSS | 9,100 bytes | 9,550 bytes (+450 bytes) |
| Images loaded on this local home view | 37,318 bytes | 37,318 bytes |
| Longest observed event duration | 32 ms | 40–88 ms in the local samples |
| Slowest measured route fetch/XHR | 140 ms | 51–296 ms |

The route click remained client-side, and the median of three post-change local samples was 29 ms faster than the single baseline sample. That is a small, variable sample, not proof that every route improved. The TTFB and LCP samples varied substantially; no reliable overall Core Web Vitals improvement can be concluded. LCP stayed below the 2.5 s target in all post-change samples and CLS stayed below 0.1. Individual event durations were 40–88 ms, but there were too few lab interactions to calculate a meaningful INP percentile. Browser fetch/XHR timings do not expose server-side Supabase query timing; no production database profile was available.

The public Vercel deployment could not be reached from this environment on this date because outbound access through its configured proxy failed. Therefore there is no post-change production LCP/INP/CLS or API timing measurement. The 12 December production figures above are the last accessible production baseline; deployment is required before a valid production comparison.

The repeatable local measurement command is `PLAYWRIGHT_BROWSER_CHANNEL=msedge node scripts/measure-local-performance.mjs http://127.0.0.1:3162` after building with `KHET_TEST_BUILD=1` and starting the build locally. In PowerShell, set those environment variables with `$env:...` before running the commands.
