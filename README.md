# Personal Space

Personal Space is a small, personal digital archive. The first version focuses on keeping track of books I own, am reading, or have finished, along with reading notes.

This repository contains the frontend application only.

## Project boundaries

- Application code: this repository
- Database schema and migrations: `personal-space-infra`
- Runtime data: Supabase PostgreSQL

The frontend intentionally does not contain migrations, a local database, or a backend service. It talks to Supabase through the repository layer in `src/repositories/`.

## Local development

1. Install Node.js 20 or newer.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy the environment template:

   ```bash
   cp .env.example .env.local
   ```

4. Set the Supabase project URL and publishable key in `.env.local`.
5. Start the Vite development server:

   ```bash
   npm run dev
   ```

The app is available at `http://localhost:5000`.

## Environment variables

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | The URL of the Supabase project |
| `VITE_SUPABASE_ANON_KEY` | The Supabase publishable/anonymous key |

The anonymous key is safe to expose in a browser only when Row Level Security is correctly configured in `personal-space-infra`. Never commit a service-role key.

## Database changes

Database schema, migrations, and Row Level Security policies belong in the `personal-space-infra` repository. When the schema changes there:

1. Apply and verify the migration in the infrastructure repository.
2. Regenerate `src/types/database.types.ts` from the Supabase schema.
3. Review the generated type changes in this repository.
4. Update the model or repository methods if the application contract changed.

The current frontend expects a `books` table with the fields represented in `src/types/database.types.ts`.

## Scripts

- `npm run dev` — start Vite on port 5000
- `npm run build` — type-check and build for production
- `npm run preview` — preview the production build
