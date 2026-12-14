# Clean Fresh-Setup Migrations

Use these four ordered files ONLY when provisioning a **brand-new** PostgreSQL / Supabase database from scratch:

1. `0001_initial_consulting_schema.sql`
2. `0002_site_content_and_rpc_schema.sql`
3. `0003_seed_site_content.sql`
4. `0004_seed_curriculum.sql`

Differences from the historical migrations applied to `qoizqgeidjzdnoqxmrvk`:
- Includes `'track-progress'` directly in `public.hero_trust_benefits` without needing a follow-up `DROP CONSTRAINT`.
- Explicitly runs `REVOKE ALL ON ... FROM public, anon, authenticated` before least-privilege `GRANT` statements on all 13 CMS tables.
- Separates `_anon_select`, `_auth_select`, and founder-only `_admin_insert` / `_admin_update` / `_admin_delete` RLS policies upfront with zero `DROP`, `DELETE`, `TRUNCATE`, or destructive `ALTER` operations.

Do **not** modify `supabase/migrations/` to rewrite history already recorded in `qoizqgeidjzdnoqxmrvk`.
