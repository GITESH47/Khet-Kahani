# Database schema

`public.account_roles` stores one role per Supabase Auth identity. Its primary key references `auth.users.id` with cascading deletion. The enum allows farmer, shopkeeper and admin and the creation timestamp defaults to the current time.

Anonymous clients have no privileges. Authenticated clients can read the row that matches their own identity. The Supabase service role can provision and read roles. The application has no public role provisioning endpoint in Milestone 1.

The migration installs `pg_trgm` for future grouped search. Marketplace, storage and moderation tables follow in their associated milestones.

