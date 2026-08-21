# Personal Space

## Run the frontend

This repository is a Vite + React + TypeScript frontend. Replit runs it with:

```bash
npm run dev
```

The development server listens on `0.0.0.0:5000` and is configured in `vite.config.ts` to accept Replit's preview proxy.

## Configuration

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the environment before using the library. The app intentionally does not create or manage a local database. Supabase migrations and Row Level Security policies belong to the separate `personal-space-infra` repository.