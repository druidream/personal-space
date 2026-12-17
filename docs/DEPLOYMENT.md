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

## Dot production publish v3

Install the workflows and `.github/scripts/dot_publish.py` together on
`main`. Both entry points fetch this script at the immutable workflow
revision. The create job checks that revision against main first. The
publisher runs on the default branch and independently verifies the
upstream run, owner, repository, attempt, ref, Git objects and current base.
Only `vite.config.ts` and `docs/DEPLOYMENT.md` may change in a release.

### Requests

Use a fresh ASCII JSON Git blob (up to 2,048 bytes) per request. The owner
creates branch `dot-publish-v3/<blob-sha>` at the exact current main SHA.
The digest covers the original bytes. Do not place credentials in public
Git objects or logs.

- Supply `repo` (`druidream/personal-space-web`), `version` (`v3`), `mode`,
  `base` (commit SHA), `tree` (Git tree SHA), `subject`, `body` (may be empty),
  `nonce` (fresh 32 lowercase hex digits) and `expires` (Unix seconds).
  Use a Conventional Commit subject. Use the same subject and body for both requests.
- Each request has at most 30 minutes from ingress creation. Both manifests
  must remain valid until promotion. Recreating a consumed digest or rerunning
  a workflow is rejected. A new nonce changes the request digest.
- `dry-run` accepts only the new file `docs/dot-publish-v3-fixture.txt`
  containing `Public Dot publish v3 fixture.` followed by one LF.
- `probe` runs the isolated build with placeholder settings. Wait for the
  entire relay to succeed. Its probe job prints `probe_manifest`, `probe_run`
  (the relay run ID), and `candidate`. This is a predicted Git commit SHA.
  No candidate object or candidate branch is created. A candidate SHA is not
  a link to a GitHub commit until a separately authorized Publish creates it.
  Both Git timestamps
  are the probe relay creation time in UTC. The message includes the
  protocol, probe digest, run ID and co-author.
- `publish` requires those three extra fields and a different nonce.
  The relay verifies the successful probe and recomputes its exact
  SHA. It rebuilds the same tree in a read-only job. A separate trusted job
  creates the commit, checks the returned SHA, Bot identity, parent,
  tree and message, then advances main without forcing it.

### Cleanup and recovery

Cleanup deletes only the authenticated transport at its captured SHA
using an explicit Git lease. A daily sweep checks for abandoned transports
older than one hour. Inspect moved refs or ambiguous run histories manually.
Run searches use the specific transport, release window or deployment SHA.
If a search is incomplete the relay stops. Keep the probe runs available
until publication completes.

A Bot promotion requests Pages with `expected_sha` using the confirmed
promotion output, even if the transport has been removed or the request
has since expired. Normal account pushes still use the Pages push trigger.
The relay requires successful build and deploy jobs for that exact SHA.
A closed production gate skips deployment and cannot report a verified release.

If main advanced but deployment is uncertain, check main and existing Pages
runs for the candidate first. Wait for an active run. Investigate failed or
skipped jobs and the production gate before retrying. If no deployment
occurred and main still equals the candidate, use the existing Pages manual
dispatch with that exact `expected_sha`. Never repeat a promotion to recover
a deployment. If main moved, review the newer revision.

### Local verification

With Git, Python 3.10+ and PyYAML, run
`python3 -B -m unittest discover -s tests -p 'test_dot_publish.py' -b`.
The tests use local Git object hashing and simulated GitHub responses.
Before rollout, validate event identities, run and job records, ref deletion,
Git commit serialization and Pages dispatch in an isolated GitHub environment.
A fixture-only dry run cannot exercise the write and deployment paths.
