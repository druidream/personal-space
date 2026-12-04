import { formHeader, type View } from '../components/layout.ts'
import { href } from '../router.ts'

export function renderSetupPage(): View {
  return {
    title: 'Setup required',
    html: `
      <div class="page-container form-page">
        ${formHeader({
          eyebrow: 'Connect the archive',
          title: 'Setup required',
          description: 'This app reads the archive from Supabase. Add a local env file before starting the dev server.',
        })}
        <div class="setup-notice">
          <span class="notice-icon">!</span>
          <div>
            <strong>Add environment variables</strong>
            <p>Copy <code>.env.example</code> to <code>.env.local</code>, then set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.</p>
          </div>
        </div>
        <ol class="steps">
          <li>Copy <code>.env.example</code> to <code>.env.local</code>.</li>
          <li>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> from the Personal Space Supabase project.</li>
          <li>Restart <code>npm run dev</code>.</li>
        </ol>
        <p class="muted">See README.md for the relationship with <code>personal-space-infra</code>.</p>
      </div>
    `,
  }
}

export function renderNotFoundPage(): View {
  return {
    title: 'Not found',
    html: `
      <div class="page-container not-found-state">
        <span class="eyebrow">404 / Not found</span>
        <h1>This page is missing.</h1>
        <p>That page is not in this archive.</p>
        <a class="button button-secondary" href="${href({ name: 'home', query: null, day: null })}">Back home</a>
      </div>
    `,
  }
}
