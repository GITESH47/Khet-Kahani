# Architecture

Next.js App Router renders the public pages and locale-aware metadata on the server. A server action stores the selected language in a persistent first-party cookie. The shared root layout uses the same locale as each page. Fonts are bundled through Fontsource and visual tokens live in the Tailwind theme.

Original images are served from `public/branding`. The public shell uses static editorial content and can run without a database connection.

The Supabase server client uses a publishable key and the request's cookies. Password actions use a separate server-only key for trusted user provisioning and rate limiting. Session writes belong in server actions or route handlers; `src/proxy.ts` refreshes expired sessions. Public requests without a Supabase token cookie skip the Auth user lookup; requests with a cookie still verify the user remotely. Public mandi reads use the anon client, while administrator reads use the cookie-backed client. PostgreSQL row-level security and server-side role checks protect account data. The development launcher uses persistent PGlite; production uses the configured hosted Supabase project.

The home page runs its independent public data queries concurrently. It does not share-cache HTML because the root layout uses the visitor's locale and account state. Only pre-compressed, content-hashed files under `public/optimized` receive immutable public caching. User photos and authenticated data remain on their access-checked routes without a public image cache.

