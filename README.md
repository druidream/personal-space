# personal-space-web

Frontend for a personal digital archive.

The first version is a book tracking system: books to read, books in progress, finished books, and reading notes. Later domains (posts, photos, projects, a resume) can be added as new pages and repositories without changing this shape.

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
        ▼
   repositories
        │
        ▼
  Supabase client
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
│   │   └── auth.ts             # sign in / sign out
│   ├── models/book.ts          # Book types and status labels
│   ├── repositories/bookRepository.ts
│   ├── types/database.types.ts # generated from infra (do not hand-edit)
│   ├── pages/                  # home, books, detail, form, sign-in
│   └── components/             # layout, book cards
├── static/                     # favicon and other public files
├── .env.example
└── README.md
```

Pages never query Supabase directly. They call `app/repositories/bookRepository.ts`.

Site copy (your name and introduction) is in `app/content/site.ts`.

## Local development

Requirements:

- Node.js 20+ (22 or 24 is fine)
- A Personal Space Supabase project whose schema matches `personal-space-infra`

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

All configuration is public-to-the-browser Vite env. Do not put the `service_role` key in this repository.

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
- schema documentation in `docs/schema.md`

The first domain is `books`, with status values `want_to_read`, `reading`, and `finished`.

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
| `#/` | Introduction, currently reading, recently finished |
| `#/books` | List books, filter by status |
| `#/books/new` | Create a book |
| `#/books/<id>` | Title, author, cover, ISBN, status, rating, dates, notes |
| `#/books/<id>/edit` | Update the book, including status and notes |
| `#/sign-in` | Email and password |

## Notes for a future you

- There is no local SQLite database and no backend server in this repo.
- Covers are URLs (`cover_url`). Storage buckets, if needed, belong in `personal-space-infra`.
- Keep new domains (posts, photos, projects) as their own tables and repositories. Do not invent a generic `contents` table in the frontend.
- Hash routing is intentional: GitHub Pages and other static hosts work without rewrite rules.
