import type { Session } from '@supabase/supabase-js'
import { site } from '../content/site.ts'
import { escapeHtml } from '../lib/html.ts'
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

  return `
    <div class="page">
      <header class="site-header">
        <a class="brand" href="${href({ name: 'home' })}">${escapeHtml(site.title)}</a>
        <nav>
          <a href="${href({ name: 'home' })}" ${route.name === 'home' ? 'aria-current="page"' : ''}>Home</a>
          <a href="${href({ name: 'books', status: null })}" ${booksActive ? 'aria-current="page"' : ''}>Books</a>
        </nav>
        <div class="header-actions">
          ${
            session
              ? `<button type="button" class="text-button" data-sign-out>Sign out</button>`
              : `<a class="text-button" href="${href({ name: 'sign-in', next: null })}">Sign in</a>`
          }
        </div>
      </header>
      <main>${view.html}</main>
      <footer class="site-footer">
        <p>${escapeHtml(site.ownerName)} · ${escapeHtml(site.title)}</p>
      </footer>
    </div>
  `
}

export function bindShell(root: HTMLElement): void {
  const button = root.querySelector('[data-sign-out]')
  button?.addEventListener('click', () => {
    void signOut().then(() => {
      window.location.hash = '/'
    })
  })
}

export function pageHeader(title: string, actions = ''): string {
  return `
    <div class="page-header">
      <h1>${escapeHtml(title)}</h1>
      ${actions ? `<div class="page-actions">${actions}</div>` : ''}
    </div>
  `
}

export function notice(message: string, kind: 'error' | 'muted' = 'muted'): string {
  return `<p class="notice notice-${kind}">${escapeHtml(message)}</p>`
}
