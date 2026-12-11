# Architecture

Next.js App Router renders the public pages and locale-aware metadata on the server. A server action stores the selected language in a persistent first-party cookie. The shared root layout uses the same locale as each page. Fonts are bundled through Fontsource and visual tokens live in the Tailwind theme.

Original images are served from `public/branding`. The public shell uses static editorial content and can run without a database connection.

The Supabase server client uses a publishable key and the request's cookies. Session writes belong in server actions or route handlers. PostgreSQL row-level security is the access boundary for account roles. A trusted provisioning flow will be implemented with authentication.

