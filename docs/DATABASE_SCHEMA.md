# Database schema

Supabase Auth users link to immutable application roles. Verified public registration records the accepted policy version. Suspension records reference existing accounts.

`mandis` contains the mandi directory. `mandi_rates` enforces one rate per mandi and date, with photos in private Storage. A database transaction enqueues obsolete photo paths. The retention action removes rows older than today's date minus 29 calendar days in Asia/Kolkata.

`farmer_profiles` and `seed_listings` model farmer profiles and inventory. `shops` permits one shop per shopkeeper identity. `shop_products` contains the catalogue. Foreign keys associate both listings and storage path prefixes with owners. Verified mobile contact is inserted by database triggers solely when consent is granted.

`crop_aliases` supports query matching across Hindi and English transliteration. Search functions yield grouped farmer or shop cards. PostgreSQL full-text expressions, trigram indexes and locality indexes support discovery. `mp_districts` provides canonical district keys.

`reviews`, `favourites`, and `reports` use typed foreign keys. One review per user and target is enforced. Reports and favourite lists are private. `moderated_targets`, `admin_audit_logs`, and `site_branding` manage application visibility, operational history, and editable bilingual copy.

The ordered migration set now contains 19 files. The final migration adds `account_recovery_codes`, which stores only a keyed hash and a short-lived claim, along with atomic claim/consume, session revocation, and administrator deletion-audit functions. It grants the server role access only to the photo-path metadata needed to remove private Storage objects during account erasure. Deleting a farmer or shopkeeper removes their Auth identity and cascades their relational data. The application removes their private Storage objects before requesting Auth deletion.

See the SQL in `supabase/migrations/` for policy definitions. Embedded integration tests recreate the Auth and Storage database interface used by these migrations.

