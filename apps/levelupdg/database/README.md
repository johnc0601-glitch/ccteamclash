# Level Up database (shared project, private schema)
The current architecture uses a dedicated **levelup** schema inside the existing Team Clash Supabase project. The old 001/002/003 scripts are reference-only for a standalone project; do not apply them to the shared database.

Apply shared_schema.sql and shared_history_import.sql to the intended project only after staging verification. These scripts create new Level Up objects, not changes to Clash tables or access policies. Keep the levelup schema out of exposed schemas. The public levelup_office_* RPCs are SECURITY INVOKER with explicit authenticated-only grants and administrator checks. Private tables use RLS; no anon or service_role grants.

Administrator activation:
1. Confirm the adult administrator's existing Supabase Auth account, or invite a dedicated adult account. Add only the verified UUID to levelup.levelup_admins. Do not automatically authorize all Clash administrators.
2. Configure LEVELUP_SUPABASE_URL and LEVELUP_SUPABASE_PUBLISHABLE_KEY for the relevant preview branch; never use service-role credentials. Keep the Office auth cookie separate from Clash cookies.
3. Verify authorized sign-in, unauthorized rejection, sign-out isolation, and loading. Do not enable the public preview with real data until verified.
4. Import the reviewed historical JSON from the authenticated Office into an empty schema. The import is atomic, rejects duplicate runs, and finalizes historical events after inserting attendance. Compare counts and resolve duplicate identities before publication.
5. Event text and external Google Photos links can be saved privately. Photo binaries are not stored in Supabase. Configure a separate image host only after its account and access model are verified. No photo or album link is published automatically.

Staging tests: synthetic administrator workflow, annual metric merge, finalized check-in lock, draft storage, non-admin read/write rejection, one-time import and duplicate rejection, all rolled back. Production remains empty until administrator activation. Do not treat the browser-local photo editor as permanent image hosting.

Preview activation: the existing confirmed administrator account is allowlisted in production, and the branch-specific preview variables use the production project's publishable key. The schema is empty; verify signed-in Office access before importing the reviewed history. Production site deployment remains unchanged.
