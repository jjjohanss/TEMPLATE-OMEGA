# AGENTS.md

## Project Context

React + Vite app, migrated off Base44. Backend is Supabase (Postgres, Auth, Storage, one Edge Function that calls the Anthropic API). Hosted as static files on cPanel/Apache. See `README.md` for setup.

## Key Files

- `src/api/supabaseClient.js`: the Supabase client. Requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`.
- `src/api/db.js`: all data, file-upload and AI calls go through here.
- `src/lib/AuthContext.jsx`: auth state. Users need `profiles.approved = true` to see data, and this is enforced by row-level security.
- `supabase/migrations/`: schema and RLS. Add new migrations as numbered files; don't edit applied ones.
- `supabase/functions/parse-listing/`: the server-side Claude call. Never call the Anthropic API from the browser.

## Working Notes

- `npm run dev` for local work; `npm run build` then upload the contents of `dist/` (including `.htaccess`).
- Never put the Supabase `service_role` key or the Anthropic key in frontend code or `VITE_*` variables.
- Run `npm run build` and `npm run lint` before finishing changes.
