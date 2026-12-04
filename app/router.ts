import { isBookStatus, type BookStatus } from './models/book.ts'
import { parseLocalDayKey } from './models/thoughtActivity.ts'

export type Route =
  | { name: 'home'; query: string | null; day: string | null }
  | { name: 'writing' }
  | { name: 'sky' }
  | { name: 'books'; status: BookStatus | null }
  | { name: 'book-search'; isbn?: string | null }
  | { name: 'book-new'; isbn?: string | null }
  | { name: 'book-detail'; id: string }
  | { name: 'book-edit'; id: string }
  | { name: 'sign-in'; next: string | null }
  | { name: 'not-found' }

export function parseRoute(hash: string): Route {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  const url = new URL(raw || '/', 'https://personal-space.local')
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const next = url.searchParams.get('next')
  const statusParam = url.searchParams.get('status')
  const status =
    statusParam && isBookStatus(statusParam) ? statusParam : null

  if (path === '/') {
    const dayParam = url.searchParams.get('d')?.trim() || null
    const day = dayParam && parseLocalDayKey(dayParam) ? dayParam : null
    const query = day ? null : url.searchParams.get('q')?.trim() || null
    return { name: 'home', query, day }
  }

  if (path === '/writing') {
    return { name: 'writing' }
  }

  if (path === '/sky') {
    return { name: 'sky' }
  }

  if (path === '/books') {
    return { name: 'books', status }
  }

  const isbnParam = url.searchParams.get('isbn')
  const isbn = isbnParam?.trim() || null

  if (path === '/books/search') {
    return { name: 'book-search', isbn }
  }

  if (path === '/books/new') {
    return { name: 'book-new', isbn }
  }

  const editMatch = path.match(/^\/books\/([^/]+)\/edit$/)
  if (editMatch) {
    return { name: 'book-edit', id: decodeURIComponent(editMatch[1]) }
  }

  const detailMatch = path.match(/^\/books\/([^/]+)$/)
  if (detailMatch) {
    return { name: 'book-detail', id: decodeURIComponent(detailMatch[1]) }
  }

  if (path === '/sign-in') {
    return { name: 'sign-in', next }
  }

  return { name: 'not-found' }
}

export function href(route: Route): string {
  switch (route.name) {
    case 'home':
      if (route.day) {
        return `#/?d=${route.day}`
      }
      return route.query ? `#/?q=${encodeURIComponent(route.query)}` : '#/'
    case 'writing':
      return '#/writing'
    case 'sky':
      return '#/sky'
    case 'books': {
      if (route.status) {
        return `#/books?status=${route.status}`
      }
      return '#/books'
    }
    case 'book-search':
      return route.isbn
        ? `#/books/search?isbn=${encodeURIComponent(route.isbn)}`
        : '#/books/search'
    case 'book-new':
      return route.isbn
        ? `#/books/new?isbn=${encodeURIComponent(route.isbn)}`
        : '#/books/new'
    case 'book-detail':
      return `#/books/${route.id}`
    case 'book-edit':
      return `#/books/${route.id}/edit`
    case 'sign-in':
      return route.next
        ? `#/sign-in?next=${encodeURIComponent(route.next)}`
        : '#/sign-in'
    case 'not-found':
      return '#/not-found'
  }
}

export function navigate(route: Route): void {
  window.location.hash = href(route).slice(1)
}

export function requiresAuth(route: Route): boolean {
  return (
    route.name === 'writing' ||
    route.name === 'sky' ||
    route.name === 'books' ||
    route.name === 'book-search' ||
    route.name === 'book-new' ||
    route.name === 'book-detail' ||
    route.name === 'book-edit'
  )
}
