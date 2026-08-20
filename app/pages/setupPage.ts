import { pageHeader, type View } from '../components/layout.ts'

export function renderSetupPage(): View {
  return {
    title: 'Setup required',
    html: `
      ${pageHeader('Setup required')}
      <p>This app reads the archive from Supabase. Add a local env file before starting the dev server:</p>
      <ol class="steps">
        <li>Copy <code>.env.example</code> to <code>.env.local</code>.</li>
        <li>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> from the Personal Space Supabase project.</li>
        <li>Restart <code>npm run dev</code>.</li>
      </ol>
      <p class="muted">See README.md for the relationship with <code>personal-space-infra</code>.</p>
    `,
  }
}

export function renderNotFoundPage(): View {
  return {
    title: 'Not found',
    html: `
      ${pageHeader('Not found')}
      <p class="empty">That page is not in this archive.</p>
      <p><a href="#/">Back home</a></p>
    `,
  }
}
