import { pageHeader, type View } from '../components/layout.ts'
import { errorMessage } from '../lib/html.ts'
import { signInWithPassword } from '../services/auth.ts'

export function renderSignInPage(next: string | null): View {
  return {
    title: 'Sign in',
    html: `
      ${pageHeader('Sign in')}
      <p class="muted">The archive is private. Use the account created in the Supabase Auth dashboard.</p>
      <form class="stack-form" data-sign-in-form>
        <label>
          Email
          <input name="email" type="email" autocomplete="username" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autocomplete="current-password" required />
        </label>
        <p class="form-error" data-form-error hidden></p>
        <button type="submit" class="button">Sign in</button>
      </form>
    `,
    bind(root) {
      const form = root.querySelector<HTMLFormElement>('[data-sign-in-form]')
      const errorEl = root.querySelector<HTMLElement>('[data-form-error]')
      if (!form || !errorEl) {
        return
      }

      form.addEventListener('submit', (event) => {
        event.preventDefault()
        errorEl.hidden = true
        const data = new FormData(form)
        const email = String(data.get('email') ?? '').trim()
        const password = String(data.get('password') ?? '')

        void signInWithPassword(email, password)
          .then(() => {
            window.location.hash =
              next && next.startsWith('/') ? next : '/books'
          })
          .catch((error: unknown) => {
            errorEl.textContent = errorMessage(error)
            errorEl.hidden = false
          })
      })
    },
  }
}
