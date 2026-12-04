import type { Session } from '@supabase/supabase-js'
import {
  bindShell,
  documentTitle,
  renderShell,
  type View,
} from './components/layout.ts'
import { hasEnv } from './env.ts'
import { escapeHtml } from './lib/html.ts'
import { renderBookDetailPage } from './pages/bookDetailPage.ts'
import { renderBookCreatePage, renderBookEditPage } from './pages/bookFormPage.ts'
import { renderBookSearchPage } from './pages/bookSearchPage.ts'
import { renderBooksPage } from './pages/booksPage.ts'
import { renderHomePage } from './pages/homePage.ts'
import { renderConstellationPage } from './pages/constellationPage.ts'
import { renderWritingPage } from './pages/writingPage.ts'
import { renderNotFoundPage, renderSetupPage } from './pages/setupPage.ts'
import { renderSignInPage } from './pages/signInPage.ts'
import {
  href,
  parseRoute,
  requiresAuth,
  type Route,
} from './router.ts'
import { subscribeToAuth } from './services/auth.ts'
import {
  confirmWritingLeave,
  releaseWritingIfClean,
  writingWouldBeLost,
} from './lib/writingGuard.ts'
import './style.css'

async function viewFor(route: Route, session: Session | null): Promise<View> {
  if (!hasEnv()) {
    return renderSetupPage()
  }

  if (requiresAuth(route) && !session) {
    return renderSignInPage(href(route).slice(1))
  }

  switch (route.name) {
    case 'home':
      return renderHomePage(Boolean(session), route.query, route.day)
    case 'writing':
      return renderWritingPage()
    case 'sky':
      return renderConstellationPage()
    case 'books':
      return renderBooksPage(route.status)
    case 'book-search':
      return renderBookSearchPage(route.isbn ?? null)
    case 'book-new':
      return renderBookCreatePage(route.isbn ?? null)
    case 'book-detail':
      return renderBookDetailPage(route.id)
    case 'book-edit':
      return renderBookEditPage(route.id)
    case 'sign-in':
      return renderSignInPage(route.next)
    case 'not-found':
      return renderNotFoundPage()
  }
}

export function startApp(root: HTMLElement): void {
  let session: Session | null = null
  let generation = 0
  let renderedUserId: string | null | undefined = undefined

  const render = async (): Promise<void> => {
    const current = ++generation
    document.body.classList.remove('is-writing', 'is-sky')
    const route = parseRoute(window.location.hash)
    root.innerHTML = renderShell({
      route,
      session,
      view: { title: 'Loading', html: '<p class="muted">Loading archive…</p>' },
    })
    document.title = documentTitle('Loading')

    try {
      const view = await viewFor(route, session)
      if (current !== generation) {
        return
      }

      root.innerHTML = renderShell({ route, session, view })
      document.title = documentTitle(view.title)
      bindShell(root)
      view.bind?.(root)
    } catch (error) {
      if (current !== generation) {
        return
      }

      const message =
        error instanceof Error ? error.message : 'Unable to render the page.'
      root.innerHTML = renderShell({
        route,
        session,
        view: {
          title: 'Error',
          html: `<p class="notice notice-error">${escapeHtml(message)}</p>`,
        },
      })
      document.title = documentTitle('Error')
      bindShell(root)
    }
  }

  let reverting = false
  window.addEventListener('hashchange', (event) => {
    if (reverting) {
      reverting = false
      return
    }
    if (event.isTrusted) {
      releaseWritingIfClean()
      if (!confirmWritingLeave()) {
        reverting = true
        history.back()
        return
      }
    }
    void render()
  })

  if (!window.location.hash) {
    window.location.hash = '/'
  }

  window.addEventListener('beforeunload', (event) => {
    if (writingWouldBeLost()) {
      event.preventDefault()
    }
  })

  if (hasEnv()) {
    subscribeToAuth((nextSession) => {
      const nextUserId = nextSession?.user.id ?? null
      session = nextSession
      if (renderedUserId !== undefined && renderedUserId === nextUserId) {
        return
      }
      renderedUserId = nextUserId
      void render()
    })
    return
  }

  void render()
}
