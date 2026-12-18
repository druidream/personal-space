# Space

Space is a personal writing archive. Nocturne is its current interface: a place to record thoughts privately, read them over time, and publish individual expressions without exposing the rest of a thought.

[Open Space](https://druidream.github.io/personal-space-web/)

## Experience

- **Thoughts** is the main timeline. Visitors can browse and search public expressions without signing in. The owner can switch between Public and All, write private thoughts, edit expressions, and publish or withdraw them individually.
- **Writing** is a private view of activity, streaks, and expression statistics.
- **Sky** is a private, interactive view of the archive. Each selectable star opens a thought.

## Architecture

This repository contains a static TypeScript and Vite application, deployed through GitHub Actions to GitHub Pages. Supabase provides authentication and the data API. The backend, not the UI, decides who can read or change data. Database migrations and Edge Functions belong in [Space Infrastructure](https://github.com/druidream/personal-space-infra).

## Local development

Use Node.js 24 and a **non-production** Supabase instance with the Nocturne RPCs installed. See the [backend contract](docs/DEVELOPMENT.md#backend-contract) for local setup boundaries.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Before starting Vite, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` to that instance's URL and browser publishable or legacy anonymous key. Never use a service-role key. Open the URL printed by Vite.

## Documentation

- [Development and backend contract](docs/DEVELOPMENT.md)
- [GitHub Pages and controlled releases](docs/DEPLOYMENT.md)
