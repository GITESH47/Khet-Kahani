# Supabase setup

The public shell runs with the example environment values blank. Use an existing Supabase project if you want to connect the application. In the project dashboard, copy the project URL and its publishable key to `.env.local` using the names in `.env.example`.

With the Supabase CLI installed and authenticated, run these commands from the repository root. Run `supabase init` once if there is no local CLI configuration.

```sh
supabase init
supabase link --project-ref YOUR_PROJECT_REF
supabase db push --dry-run
supabase db push
```

The foundation migration creates the account role enum and table and enables PostgreSQL trigram search. The migration tests use embedded PostgreSQL with local fixtures for the schemas and roles that Supabase normally supplies. Project connectivity, hosted migration application, and SMS will require separate verification with the intended project.

