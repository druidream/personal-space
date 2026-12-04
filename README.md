# personal-space-web

Frontend for a personal digital archive.

The front room is for thoughts: write one down, then find it later by the words themselves. Later domains (posts, photos, projects, a resume) can be added as new pages and repositories without changing this shape.

This repository is the application only. It does not own the database.

## Source of truth

| Concern | Lives in |
| --- | --- |
| Application code and UI | this repository (`personal-space-web`) |
| Database schema, migrations, RLS | [`personal-space-infra`](https://github.com/druidream/personal-space-infra) |
| Runtime data | Supabase PostgreSQL |

Schema changes are never made here. If the UI needs a new column or constraint, land a migration in `personal-space-infra` first, apply it, then regenerate TypeScript types in this repo.

```text
pages / components
        │
        ├── repositories  →  Supabase Data API  →  books (personal records)
        │
        └── services      →  Edge Function search-book  →  catalog metadata
```

## Architecture

Vite loads `src/main.ts`. The application lives in `app/`.

```text
personal-space-web/
├── src/main.ts                 # Vite entry
├── app/
│   ├── main.ts                 # routing, auth, page render
│   ├── env.ts                  # VITE_SUPABASE_* validation
│   ├── content/site.ts         # name, intro, copy you can edit
│   ├── services/
│   │   ├── supabase.ts         # browser client
│   │   ├── auth.ts             # sign in / sign out
│   │   └── bookSearch.ts       # ISBN lookup via search-book
│   ├── models/
│   │   ├── book.ts             # personal Book types and status labels
│   │   └── bookMetadata.ts     # catalog metadata from ISBN search
│   ├── repositories/bookRepository.ts
│   ├── types/database.types.ts # generated from infra (do not hand-edit)
│   ├── pages/                  # home, books, search, detail, form, sign-in
│   └── components/             # layout, book cards
├── static/                     # favicon and other public files
├── .env.example
└── README.md
```

Pages never query Supabase or Edge Functions directly. Personal library rows go through `app/repositories/bookRepository.ts`. ISBN lookup goes through `app/services/bookSearch.ts`.

Site copy (your name and introduction) is in `app/content/site.ts`.

## ISBN search

Add book (`#/books/search`) looks up a title by ISBN, shows the catalog result, then lets you choose whether to save it. Search does not create a `books` row. Adding to the library is a separate action.

```text
#/books/search
        │
        │  searchBookByIsbn(isbn)
        ▼
search-book Edge Function
        │
        ▼
BookMetadata (catalog)
        │
        │  user confirms
        ▼
createBook() → books (personal record)
```

This app talks only to the backend. It does not call external book APIs, does not contain provider keys, and must not query the `book_metadata` cache table. That cache is private to the Edge Function.

`searchBookByIsbn()` is the only lookup entry point. Barcode scanning or camera ISBN recognition should decode an ISBN, then call that function. Manual entry remains `#/books/new`.

`Book` / `BookInsert` are personal reading records. `BookMetadata` is external catalog data. Mapping from catalog to a library row lives in `bookInsertFromMetadata()` and copies title, author, ISBN-13, and cover URL only — not notes, dates, or rating.

You can deep-link a lookup with `#/books/search?isbn=9780593135204`.

## Local development

Requirements:

- Node.js 20+ (22 or 24 is fine)
- A Personal Space Supabase project whose schema matches `personal-space-infra`
- The `search-book` Edge Function deployed on that project (or served from a local infra stack)

Install dependencies from the repository root:

```bash
npm install
```

If `npm install` cannot write to `node_modules` (for example that folder is owned by root), fix ownership and reinstall:

```bash
sudo chown -R "$(whoami)" node_modules
npm install
```

Copy environment variables:

```bash
cp .env.example .env.local
```

Fill in the Personal Space project values (see below), then start the dev server:

```bash
npm run dev
```

Open the printed local URL. Routes are hash-based (`#/books`, `#/books/<id>`), so the app can be hosted as static files later without a server-side router.

Useful scripts:

```bash
npm run dev       # Vite dev server
npm run build     # typecheck and production build
npm run preview   # serve the production build
```

## Environment variables

All configuration is public-to-the-browser Vite env. Do not put the `service_role` key or any book-provider API keys in this repository. Provider secrets belong in `personal-space-infra` Edge Function secrets.

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL, e.g. `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Anon key or publishable key from the Supabase project API settings |

Create `.env.local` from `.env.example`. Vite only exposes variables prefixed with `VITE_`. Restart the dev server after changing them.

The Personal Space project currently linked from `personal-space-infra` uses ref `vowjvcuadencijrrlume`. Confirm the URL and keys in the Supabase dashboard rather than copying keys into git.

## Authentication

Row Level Security on `books` allows only the `authenticated` role to select, insert, update, and delete. Unauthenticated (`anon`) requests are denied.

This app therefore includes a sign-in page, not public registration:

1. In the Supabase dashboard, create your user: **Authentication → Users → Add user**.
2. Sign in from `#/sign-in` with that email and password.
3. Home still shows the introduction when signed out. Currently reading, recently finished, and all book pages require a session.

If the archive should become publicly readable later, add an `anon` select policy in `personal-space-infra`. Do not weaken RLS from this frontend.

## Relationship with personal-space-infra

`personal-space-infra` owns:

- SQL migrations
- tables, enums, constraints, indexes
- Row Level Security policies
- database functions
- Edge Functions (`search-book` for ISBN lookup)
- schema documentation in `docs/schema.md`
- ISBN API contract in `docs/isbn-search.md`

The first domain is `books`, with status values `want_to_read`, `reading`, and `finished`. ISBN search depends on the `search-book` function in that repository. Deploy it (or `supabase functions serve search-book` against a local stack) before using `#/books/search`. If you point this app at a local stack, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `supabase status`.

Typical change flow:

1. Add a migration in `personal-space-infra`.
2. Apply it locally (`supabase db reset` or `supabase db push`).
3. Generate types into this repository (next section).
4. Update repositories and pages against the new types.

Do not create tables in the Supabase dashboard. They will drift from the infra repository.

## Updating database types after schema changes

`app/types/database.types.ts` should be generated, not hand-written. After the target database has the latest migrations, run one of these from `personal-space-infra`:

Local stack:

```bash
supabase gen types typescript --local > ../personal-space-web/app/types/database.types.ts
```

Linked remote project:

```bash
supabase gen types typescript --linked > ../personal-space-web/app/types/database.types.ts
```

Known project ref:

```bash
supabase gen types typescript --project-id <project-id> > ../personal-space-web/app/types/database.types.ts
```

Then:

1. Commit the regenerated file in this repository.
2. Fix TypeScript errors in `app/models` and `app/repositories` if columns changed.
3. Do not edit the generated file by hand.

Domain aliases stay in `app/models/book.ts`:

```ts
export type Book = Database['public']['Tables']['books']['Row']
export type BookInsert = Database['public']['Tables']['books']['Insert']
export type BookUpdate = Database['public']['Tables']['books']['Update']
export type BookStatus = Database['public']['Enums']['book_status']
```

## Current pages

| Route | What it does |
| --- | --- |
| `#/` | Signed out: introduction. Signed in: write a thought, browse the latest 50, and search by the words themselves |
| `#/books` | List books, filter by status |
| `#/books/search` | ISBN lookup, then optionally add to the library |
| `#/books/new` | Create a book by entering details manually |
| `#/books/<id>` | Title, author, cover, ISBN, status, rating, dates, notes |
| `#/books/<id>/edit` | Update the book, including status and notes |
| `#/sign-in` | Email and password |

## Notes for a future you

- There is no local SQLite database and no backend server in this repo.
- ISBN search is an Edge Function in `personal-space-infra`, not a frontend API client.
- Covers are URLs (`cover_url`). Storage buckets, if needed, belong in `personal-space-infra`.
- Keep new domains (posts, photos, projects) as their own tables and repositories. Do not invent a generic `contents` table in the frontend.
- Hash routing is intentional: GitHub Pages and other static hosts work without rewrite rules.
