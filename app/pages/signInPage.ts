import { formHeader, type View } from '../components/layout.ts'
import { errorMessage } from '../lib/html.ts'
import { signInWithPassword } from '../services/auth.ts'

export function renderSignInPage(next: string | null): View {
  return {
    title: 'Sign in',
    html: `
      <div class="page-container form-page">
        ${formHeader({
          eyebrow: 'Private archive',
          title: 'Sign in',
          description: 'Use the account created in the Supabase Auth dashboard.',
        })}
        <form class="book-form" data-sign-in-form>
          <div class="form-section">
            <span class="form-section-number">01</span>
            <div class="form-section-fields">
              <label>
                Email
                <input name="email" type="email" autocomplete="username" required />
              </label>
              <label>
                Password
                <input name="password" type="password" autocomplete="current-password" required />
              </label>
              <p class="form-error" data-form-error hidden></p>
            </div>
          </div>
          <div class="form-actions">
            <button type="submit" class="button">Sign in</button>
          </div>
        </form>
      </div>
    `,
    bind(root) {
      const form = root.querySelector<HTMLFormElement>('[data-sign-in-form]')
      const errorEl = root.querySelector<HTMLElement>('[data-form-error]')
      if (!form || !errorEl) {
        return
      }

      const submit = form.querySelector<HTMLButtonElement>('[type="submit"]')

      form.addEventListener('submit', (event) => {
        event.preventDefault()
        errorEl.hidden = true
        if (submit) {
          submit.disabled = true
        }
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
            if (submit) {
              submit.disabled = false
            }
          })
      })
    },
  }
}
