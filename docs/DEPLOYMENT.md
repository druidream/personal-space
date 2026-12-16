# GitHub Pages deployment

Personal Space is a static Vite app. The production entry point is
`https://druidream.github.io/personal-space-web/`. For a direct link, keep
the fragment: `/personal-space-web/#/books`. No server rewrite is required.
Use `npm run build -- --mode pages` to reproduce the project-site build
in `dist/`; the normal development server still starts at `/`.

Set the Pages publishing source to **GitHub Actions**. The workflow
type-checks, builds, and checks generated asset paths on main updates.
The production deployment gate stays closed unless the repository
variable `PERSONAL_SPACE_PRODUCTION_READY` is set to `true`. Set it only
after verifying the production Supabase project's authorized users and
data policies (including restrictions on self-signup and anonymous
sign-in). Check `books`, `thoughts`, and `thought_links` and the
`search_thoughts` RPC in production. A frontend route guard does not
authorize API requests. Do not go live if the migration or access-policy
review is incomplete. The workflow needs the repository variable `VITE_SUPABASE_URL` and the
repository Actions secret `VITE_SUPABASE_ANON_KEY` (for log masking only).
Both are public browser values after deployment; never supply a service-role key, Supabase secret key, database password, or
provider credential.

The current app uses email/password sign-in, not a redirect-based
login flow. For Supabase Auth email flows, use the exact production site
URL. Keeping the local redirects you still use does not require adding
a wildcard for the Pages domain. Test sessions on the production
origin: a localhost browser session does not carry over.

Keep the fragment in direct links to `#/writing` or `#/sky`, too.
The frontend does not create or modify the Supabase schema. ISBN lookup
still uses the existing `search-book` Edge Function. Verify that the
function is deployed and accepts the production origin before signing
off on ISBN search.

The owner-installed v2 relay accepts only `vite.config.ts` and
`docs/DEPLOYMENT.md` for this deployment. Changes are independently
built with dummy browser configuration, bound to one candidate commit,
and promoted without forcing main. A Bot promotion explicitly
dispatches the Pages workflow with the expected SHA; main pushes from
regular GitHub accounts use the normal push trigger. Workflow files
cannot be changed through the relay.
