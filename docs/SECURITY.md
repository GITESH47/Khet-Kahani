# Security design

- Supabase Auth stores password verifiers and issues sessions. The application validates registration CAPTCHA and applies database-backed rate limits.
- An authenticated identity receives one role. Public registration cannot assign administrator status. The trusted setup procedure provisions authorized, confirmed administrator IDs.
- Shop, farmer, listing, product, report and review policies enforce database ownership. Suspension blocks public visibility and applicable updates. Moderated resources are omitted from public queries and media routes.
- Shop owner names and phone numbers become public only through their respective settings. Phone values come from the number entered at signup. CAPTCHA does not verify number ownership.
- Images use private buckets and ownership checks. Application uploads are decoded and normalized to WebP, removing EXIF metadata and limiting image size. Published objects are retrieved through access-checked routes.
- Review, report and moderation actions validate input on the server. Audit logs record administrative moderation and branding changes. Role checks apply again inside sensitive database functions.
- Password recovery codes are random, shown once, stored as keyed HMAC hashes and claimed atomically for a short window. Recovery revokes existing sessions. Administrators use an operator-managed recovery path.
- Farmers and shopkeepers can request permanent erasure after re-entering their password and confirming the action. Administrators can erase a non-admin account after re-authenticating. The app removes private images before deleting the Auth identity; Auth foreign-key cascades remove linked application records. Admin deletion attempts are audited.
- Keep the maintenance key and cleanup authorization secret server-only. Never place them in public environment variables or browser bundles. Rotate them according to hosting and Supabase procedures.
- The service worker caches a public offline fallback. Account pages, listings, photos, API responses and map tiles are fetched normally.
- Hosted sign-in, storage policies, application rate limits, and deployment controls require acceptance against the configured staging project.
