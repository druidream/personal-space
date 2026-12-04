import type { Session } from '@supabase/supabase-js'
import { site } from '../content/site.ts'
import { escapeHtml } from '../lib/html.ts'
import { confirmWritingLeave, releaseWritingIfClean } from '../lib/writingGuard.ts'
import { href, type Route } from '../router.ts'
import { signOut } from '../services/auth.ts'

export type View = {
  title: string
  html: string
  bind?: (root: HTMLElement) => void
}

export function documentTitle(pageTitle: string): string {
  return pageTitle === site.title
    ? site.title
    : `${pageTitle} · ${site.title}`
}

export function renderShell(options: {
  route: Route
  session: Session | null
  view: View
}): string {
  const { route, session, view } = options
  const booksActive =
    route.name === 'books' ||
    route.name === 'book-search' ||
    route.name === 'book-new' ||
    route.name === 'book-detail' ||
    route.name === 'book-edit'

  const authAction = session
    ? `<button type="button" class="nav-auth" data-sign-out>Sign out</button>`
    : `<a class="nav-auth" href="${href({ name: 'sign-in', next: null })}">Sign in</a>`

  return `
    <div class="app-shell">
      <header class="site-header">
        <a class="wordmark" href="${href({ name: 'home', query: null, day: null })}" aria-label="${escapeHtml(site.title)} home">
          <span class="wordmark-symbol" aria-hidden="true">◒</span>
          <span>personal space</span>
        </a>
        <button
          class="menu-button"
          type="button"
          data-menu-toggle
          aria-label="Toggle navigation"
          aria-expanded="false"
        >
          <span></span>
          <span></span>
        </button>
        <nav class="site-nav" data-site-nav>
          <a href="${href({ name: 'home', query: null, day: null })}" ${route.name === 'home' ? 'aria-current="page"' : ''}>Home</a>
          <a href="${href({ name: 'books', status: null })}" ${booksActive ? 'aria-current="page"' : ''}>Books</a>
          ${authAction}
        </nav>
      </header>
      <main>${view.html}</main>
      <footer class="site-footer">
        <span>${escapeHtml(site.footerNote)}</span>
        <span>${escapeHtml(site.ownerName)} / ${escapeHtml(site.title)}</span>
      </footer>
    </div>
  `
}

export function bindShell(root: HTMLElement): void {
  const nav = root.querySelector<HTMLElement>('[data-site-nav]')
  const toggle = root.querySelector<HTMLButtonElement>('[data-menu-toggle]')

  toggle?.addEventListener('click', () => {
    const open = nav?.classList.toggle('site-nav-open') ?? false
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false')
  })

  const button = root.querySelector('[data-sign-out]')
  button?.addEventListener('click', () => {
    releaseWritingIfClean()
    if (!confirmWritingLeave()) {
      return
    }
    void signOut().then(() => {
      window.location.hash = '/'
    })
  })
}

export function pageIntro(options: {
  eyebrow: string
  title: string
  description?: string
  actions?: string
}): string {
  const description = options.description
    ? `<p>${escapeHtml(options.description)}</p>`
    : ''

  return `
    <section class="page-intro">
      <div>
        <span class="eyebrow">${escapeHtml(options.eyebrow)}</span>
        <h1>${escapeHtml(options.title)}</h1>
        ${description}
      </div>
      ${options.actions ?? ''}
    </section>
  `
}

export function formHeader(options: {
  eyebrow: string
  title: string
  description: string
}): string {
  return `
    <div class="form-header">
      <span class="eyebrow">${escapeHtml(options.eyebrow)}</span>
      <h1>${escapeHtml(options.title)}</h1>
      <p>${escapeHtml(options.description)}</p>
    </div>
  `
}

export function notice(message: string, kind: 'error' | 'muted' = 'muted'): string {
  const className = kind === 'error' ? 'error-notice' : 'notice'
  return `<p class="${className}">${escapeHtml(message)}</p>`
}
