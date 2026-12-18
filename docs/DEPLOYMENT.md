# GitHub Pages deployment

Space is a static Vite application at
[the GitHub Pages project site](https://druidream.github.io/personal-space-web/).
The Pages build uses the `/personal-space-web/` base path and outputs `dist/`.
Hash-based entry points do not require a server rewrite. The Nocturne
homepage is the project root.

GitHub Pages uses **GitHub Actions** as its publishing source. See
[the Pages workflow](../.github/workflows/pages.yml) for the exact inputs and
build checks. It only deploys when `PERSONAL_SPACE_PRODUCTION_READY=true`
and the commit being deployed is still at the expected main revision.

| Setting | GitHub location |
| --- | --- |
| `PERSONAL_SPACE_PRODUCTION_READY` | Repository variable |
| `VITE_SUPABASE_URL` | Repository variable |
| `VITE_SUPABASE_ANON_KEY` | Actions secret for log masking; the value is public in the browser build |

Use a publishable key or a legacy anon JWT for the configured project, never
a service-role key, Supabase secret key, database password or provider
credential. Building the frontend does not apply migrations.

Before a backend-dependent release, confirm that the Nocturne RPCs are
present, owner binding is correct, anonymous requests can only see the public
projection, and authenticated non-owners cannot manage the archive. For auth
or permission changes, verify private-by-default saves and per-expression
publication and withdrawal against a compatible test backend first. Test
email/password sign-in on the production origin when its behavior is in
scope; localhost sessions do not carry over. A frontend route guard is not
a substitute for API authorization.

## Agent execution

For explicitly authorized routine development, bug fixes, visual fidelity fixes and documentation, run the relevant checks, make an English commit and push it to the intended repository without requesting a second review. If work starts on an isolated branch, integrate it into the intended branch through the repository's approved process. A temporary branch or archive alone is not delivery. Report the remote commit, checks, and any blockers.

Ask the owner before new product or design decisions not settled by the specification; changes to permissions, security policy, or data semantics; destructive or irreversible operations; material scope expansion; or work that cannot safely proceed without owner action or credentials. Never request secrets in chat.

A Git push is not production-release authorization. Normal pushes to `main` can trigger Pages, so check the actual workflow before integrating work scoped to no deployment. Use the existing v3 controls for production releases. Do not edit workflow triggers or the v3 allowlist just to land a routine change.

## Dot production publish v3

Install the workflows and `.github/scripts/dot_publish.py` together on
`main`. Both entry points fetch this script at the immutable workflow
revision. The create job checks that revision against main first. The
publisher runs on the default branch and independently verifies the
upstream run, owner, repository, attempt, ref, Git objects and current base.
The path and size restrictions in [the publisher script](../.github/scripts/dot_publish.py)
are authoritative. Do not assume README files or arbitrary paths under
`docs/` are eligible. A docs-only fast-forward on main is not a no-deploy
mechanism: the Pages workflow also listens for normal pushes to main.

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
