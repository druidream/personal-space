# Development

Start with the [quick setup](../README.md#local-development). Node.js 24 matches CI. `.env.local` is local configuration; every `VITE_` value is exposed to the browser. Restart Vite after changing it.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server at the root path. |
| `npm run build` | Type-check and build static files into `dist/`. |
| `npm run build -- --mode pages` | Build for the GitHub Pages project path. |
| `npm run preview` | Preview the latest build locally. Use its configured base path. |

## Backend contract

The [Nocturne repository adapter](../app/publication/repository.ts) calls Supabase Data API procedures for the scoped feed, search, expressions and mutations. `space_core_feed` is the primary feed endpoint; the legacy `search_thoughts` procedure is not its substitute. Owner mode uses Supabase email/password authentication and checks `is_space_owner`. A signed-in user without the owner binding is not an owner. Guests do not need an account for Public.

Use an isolated backend with the Nocturne migrations and, for owner tests, a synthetic Auth user with an owner binding. The tracked Infra migrations provision the database schema and RPCs, not the Auth user or owner binding. See [Infra's schema notes](https://github.com/druidream/personal-space-infra/blob/main/docs/schema.md); never point a development fixture at production.

Record time is editable and drives ordering and date filtering. Private expressions must not affect guest search matches or be returned by the Public API. Check guest, owner, and authenticated non-owner roles whenever changing the adapter. Also check private-by-default saves, per-expression publication and withdrawal, and draft preservation after conflicts.

## Types and retained compatibility code

The old Books entry remains in [the application entry point](../src/main.ts) for compatibility. It is not the Nocturne landing experience. It still depends on the Infra `search-book` function for ISBN lookup.

[Generated database types](../app/types/database.types.ts) and the typed Nocturne adapter are separate: changing generated types does not update or verify the RPC contract. When needed, generate types from an isolated backend with the matching schema, review the diff before replacing the tracked type file, then run `npm run build`. See the [Supabase CLI reference](https://supabase.com/docs/reference/cli/supabase-gen-types). Do not regenerate from a checkout known to be behind the intended deployment schema.
