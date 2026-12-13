# Administrator guide

Provision confirmed owner identities using [the authentication guide](AUTHENTICATION.md). Sign in through the ordinary phone login page. Open **My account → Manage mandis**.

Create a mandi with a name and district. Add translated names and an address when available. Choose the mandi, publication date, and a JPEG, PNG or WebP image up to 5 MB. Check the preview and publish. If a rate already exists for that mandi and date, explicitly select **Replace existing photo** and choose the new image. To remove a published rate, select it in the delete form.

Dates follow Asia/Kolkata. Public access stops after 30 calendar days including today. To remove expired objects, configure a private Supabase secret key and an independent random cleanup secret of at least 32 characters in the server environment. Schedule a daily HTTPS POST to `/api/maintenance/mandi` with the cleanup secret as a Bearer token. A local Task Scheduler job or another authorized scheduler can make this request. Use **Clean up old photos** for an immediate run. The endpoint queues expired or replaced paths before deleting storage files, retries queued paths on subsequent calls, and logs successful cleanup counts.

Apply all repository migrations before using the dashboard. A configured Supabase Storage instance is required to verify actual uploads, downloads and physical object cleanup.
