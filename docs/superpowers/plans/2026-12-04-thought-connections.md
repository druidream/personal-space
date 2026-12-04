# Thought Connections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let two independent thoughts share one untyped, bidirectional connection that can be read and removed without deleting either thought.

**Architecture:** A `thought_links` edge table stores one unordered pair of thought ids. Thoughts stay as they are: no parent, no link column, no relationship kind. The home card, including search and day view, gains a quiet footnote for reading, connecting, and disconnecting. A new related thought is an ordinary `thoughts` row, then one edge.

**Tech Stack:** Postgres migration in `personal-space-infra`, Supabase client, vanilla TypeScript, existing hash router and home card.

**Spec:** The requirements below. There is no separate spec file.

## Global Constraints

- Each thought stays an independent, equal row. No `parent_id`, no hierarchy, no link stored on `thoughts`.
- A connection is untyped and bidirectional for this pre-MVP. No kind, label, direction, or `user_id` column. That is a current choice; a later version may add relationship meaning without making either thought a parent.
- Connecting an existing thought and writing a new related thought are both supported. The new row uses `createThought`, so Timeline, the heatmap, and writing stats count it through `created_at`, `body`, and `versions` with no special case.
- Disconnect deletes the edge only. Deleting a thought deletes its edges and leaves the other thought.
- The entry is one quiet control on the card, under the text. Edit, Delete, Review, language, Focus, the composer, Books, Sky, and Writing stay as they are.
- Open Questions, Time Capsule, Thought Evolution, and sky lines are out of this version.
- No AI API, no new dependency, no preventive refactor of `homePage.ts` beyond the card hook this feature needs.
- UI copy is English. Render thought text with `escapeHtml` or `textContent`.
- Apply the migration to the local database only. `supabase db push`, `--linked` type generation, and remote SQL wait for a separate explicit authorization. Approving this plan is not that authorization.
- Do not change `.env.local`. For browser verification, start a separate dev server with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` already set in the process environment so they point at the local API. Do not insert remote thoughts or links.

## Review Focus

- Either insertion order of the same two ids is one edge. Task 1 checks the table; Task 2 checks `orderedPair`.
- Disconnect leaves both thoughts in place. Task 4 deletes only the edge; Task 5 checks the local rows.
- Deleting a thought removes its edges and leaves the other thought's body and `created_at`. Task 1 uses `on delete cascade`; Task 5 checks the surviving row.
- A related thought written from a card is a normal `thoughts` row, and the page hash (`#/`, `#/?d=`, or `#/?q=`) stays unchanged. Task 4 calls `createThought` then reloads the current route.
- A linked thought outside the current 50, day, or search results is still readable from the card. Task 3 loads it by id; Task 4 renders that loaded body.

---

### Task 1: Undirected edge table

**Files:**

- Create: `personal-space-infra/supabase/migrations/20261204120000_thought_links.sql`
- Modify: `personal-space-infra/docs/schema.md`

**Interfaces:**

- Consumes: `public.thoughts(id)`
- Produces: `public.thought_links(thought_a uuid, thought_b uuid, created_at timestamptz)` with primary key `(thought_a, thought_b)` and `thought_a < thought_b`

- [ ] **Step 1: Add the migration**

The table is the edge list. `thought_a` is the lesser uuid. A before-insert trigger swaps the pair so either client order lands on the same row. The check rejects a self-link because a swap leaves the two ids equal.

```sql
create table public.thought_links (
  thought_a uuid not null references public.thoughts (id) on delete cascade,
  thought_b uuid not null references public.thoughts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (thought_a, thought_b),
  constraint thought_links_ordered check (thought_a < thought_b)
);
```

Trigger function `public.thought_links_order()`, `language plpgsql`, `security invoker`, `search_path = ''`: when `new.thought_a > new.thought_b`, swap the two fields and return `new`. Index `thought_links_thought_b_idx` on `(thought_b)`. The primary key covers `thought_a`.

RLS enabled. Authenticated policies for select, insert, and delete, each `using (true)` / `with check (true)`. No update policy and no update grant. `grant select, insert, delete on public.thought_links to authenticated`. Revoke execute on the trigger function from `public`, `anon`, and `authenticated`, then grant execute to `authenticated`.

Comment the table: one undirected connection between two thoughts; deleting a thought removes the connection and leaves the other thought.

- [ ] **Step 2: Document it in `docs/schema.md`**

Add `thought_links` to the ER diagram and the tables section. State that it is not a parent, that `thought_a < thought_b`, and that cascade deletion does not delete the surviving thought. Add the table to the privilege paragraph. Do not document a relationship kind.

- [ ] **Step 3: Apply it locally**

From `personal-space-infra`, apply pending migrations to the local stack only. If Docker or local Supabase is not running, stop this step and leave the SQL unapplied. Do not use the linked remote project.

- [ ] **Step 4: Check the local constraints**

When the local database is up, insert two thoughts, insert the pair in both orders, and expect one row. Insert a row with both columns equal and expect the check to fail. Delete one thought and expect the other row to remain and the edge to be gone. Delete an edge between two surviving thoughts and expect both thoughts to remain.

- [ ] **Step 5: Commit the infra repo**

```bash
git add supabase/migrations/20261204120000_thought_links.sql docs/schema.md
git commit -m "$(cat <<'EOF'
Record an undirected connection between two thoughts.

EOF
)"
```

### Task 2: Pair ordering

**Files:**

- Create: `personal-space-web/app/models/thoughtLink.ts`

**Interfaces:**

- Consumes: none
- Produces: `orderedPair(a: string, b: string): { thought_a: string; thought_b: string }`

- [ ] **Step 1: Write the failing check**

Run with `node --experimental-strip-types`. Assert:

- `orderedPair('b0000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000')` returns `thought_a` starting with `a` and `thought_b` starting with `b`
- the same pair in the other order, including uppercase input, returns that same object
- `orderedPair(id, id)` throws

Expected: the import fails because the module does not exist.

- [ ] **Step 2: Implement `orderedPair`**

Compare `a.trim().toLowerCase()` and `b.trim().toLowerCase()` with `<`. Throw `Error('A thought cannot connect to itself.')` when the two lowercase ids are equal or either side is empty. Return the lowercase ids.

- [ ] **Step 3: Re-run the check**

Expected: the three assertions pass.

- [ ] **Step 4: Commit**

```bash
git add app/models/thoughtLink.ts
git commit -m "$(cat <<'EOF'
Order a thought connection so either direction is one pair.

EOF
)"
```

### Task 3: Link repository

**Files:**

- Modify: `personal-space-web/app/types/database.types.ts` by local generation, after Task 1 has been applied locally
- Create: `personal-space-web/app/repositories/thoughtLinkRepository.ts`
- Modify: `personal-space-web/app/repositories/thoughtRepository.ts`

**Interfaces:**

- Consumes: `orderedPair`, `Thought`, `getSupabase`
- Produces, from `thoughtLinkRepository.ts`:
  - `listThoughtLinks(ids: string[]): Promise<{ thought_a: string; thought_b: string; created_at: string }[]>`
  - `createThoughtLink(a: string, b: string): Promise<void>`
  - `deleteThoughtLink(a: string, b: string): Promise<void>`
- Produces, from `thoughtRepository.ts`:
  - `listThoughtsByIds(ids: string[]): Promise<Pick<Thought, 'id' | 'body' | 'versions' | 'created_at'>[]>`

- [ ] **Step 1: Generate types from the local database**

From `personal-space-infra`:

```bash
supabase gen types typescript --local > ../personal-space-web/app/types/database.types.ts
```

Do not run `--linked`. If the local database does not have the migration, skip this step rather than generating from the remote project.

- [ ] **Step 2: Implement the four functions**

`listThoughtLinks` returns `[]` for an empty id list. Otherwise select `thought_a, thought_b, created_at` with `or(thought_a.in.(...), thought_b.in.(...))`.

`createThoughtLink` inserts `orderedPair(a, b)`. A unique-violation error (`23505`) resolves without throwing, because the trigger may have turned the second direction into the existing row.

`deleteThoughtLink` deletes that ordered pair.

`listThoughtsByIds` returns `[]` for an empty list. Otherwise select `id, body, versions, created_at` with `.in('id', ids)`.

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```

Expected: exit 0.

- [ ] **Step 4: Commit**

```bash
git add app/types/database.types.ts app/repositories/thoughtLinkRepository.ts app/repositories/thoughtRepository.ts
git commit -m "$(cat <<'EOF'
Read and change thought connections without changing the thoughts.

EOF
)"
```

### Task 4: Card footnote

**Files:**

- Modify: `personal-space-web/app/pages/homePage.ts`
- Modify: `personal-space-web/app/style.css`
- Create: `personal-space-web/app/components/thoughtConnections.ts`

**Interfaces:**

- Consumes: Task 3 functions, `createThought`, `searchThoughts`, `listRecentThoughts`, `escapeHtml`, `THOUGHT_LANGUAGES`, `parseThoughtVersions`, `reloadPage`
- Produces: connection markup inside each `.thought`, bound for the thoughts rendered on this visit

- [ ] **Step 1: Load edges for the cards on the page**

In `renderHomePage`, after the timeline, search, or day list is loaded, call `listThoughtLinks` with those ids. Collect the endpoint ids that are not already in the list, then `listThoughtsByIds`. Pass each card its edges, newest `created_at` first, and the other thought's `id`, `body`, `versions`, and `created_at`.

This same card path covers `#/`, `#/?q=`, and `#/?d=`. Do not add a route.

- [ ] **Step 2: Render the footnote**

Place `.thought-links` after the language form and before `.thought-meta`.

When the thought has connections, show the mono label `With` and one text button per other thought. The button text is the original body collapsed to one line, trimmed, and cut at 80 characters with `…`. Store the other id on `data-connection`.

Always end the block with a text button `Connect`. It is not in the Edit / Review / Delete row.

`Connect` reveals one panel and closes any other card's panel:

- Find: `<input type="search" placeholder="Find a thought">`. An empty value shows the first 5 of `listRecentThoughts()` after removing this thought and thoughts already connected. A non-empty value waits 200ms, then uses `searchThoughts` with the same removal. Enter runs the search and does not submit the write form. Choosing a result calls `createThoughtLink` and `reloadPage()`.
- Write: a textarea with placeholder `A related thought`, plus `Save` and `Cancel`. Save calls `createThought`, then `createThoughtLink` with the source id and the new id, then `reloadPage()`. `reloadPage()` keeps the current hash. An empty body shows `Write something first.` If the thought insert succeeds and the link insert fails, show `Could not connect them.` and keep that thought id. Another Save links the same thought, or updates it first when the text changed, and does not insert a second thought. Cancel drops the remembered id; the already created thought stays.

Clicking a connection expands it under that line: the same time label the card uses, the full original body, and each saved version in `THOUGHT_LANGUAGES` order with its endonym. Show the `Original` label only when a version exists. `Disconnect` sits under that text, with no confirm dialog, and calls `deleteThoughtLink` then `reloadPage()`.

While the edit form or the add-language form is open, hide `.thought-links`. Closing those forms shows it again.

- [ ] **Step 3: Style it as a footnote**

Use the existing mono eyebrow for `With`, `Find`, and `Write`. Connection lines are borderless serif text, left aligned, in the card's muted ink, turning to full ink on hover. The expanded body reuses the card body size. `Disconnect` is a text button under the expanded body. Keep the panel in normal document flow. Add no new color.

- [ ] **Step 4: Typecheck**

```bash
npx tsc --noEmit
```

Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add app/pages/homePage.ts app/style.css app/components/thoughtConnections.ts
git commit -m "$(cat <<'EOF'
Connect two thoughts from the card that holds one of them.

EOF
)"
```

### Task 5: Local proof, remote untouched

**Files:** none

- [ ] **Step 1: Re-run the pair check and `npx tsc --noEmit`**

Expected: both pass.

- [ ] **Step 2: Verify in a browser pointed at local Supabase**

Start Vite with the local API URL and anon key in the process environment. Do not edit `.env.local`. Sign in to the local project, connect two thoughts, write a related thought, disconnect without deleting either thought, and confirm a failed link can be retried without a second thought. A thought outside the current list is still readable from the card. The hash stays on `#/`, `#/?d=`, or `#/?q=`.

- [ ] **Step 3: Read the local edge behavior**

Expect one row for both insertion orders, no self-link, both thoughts surviving a disconnect, and one thought surviving deletion of the other.

- [ ] **Step 4: Stop**

Do not deploy the migration and do not write to the remote project. Remote use waits for a separate authorization. If `thought_links` is absent, the home page still renders the existing timeline without the footnote.
