import { BOOK_STATUS_LABELS, type Book, type BookStatus } from '../models/book.ts'
import { escapeHtml } from '../lib/html.ts'
import { href } from '../router.ts'

export function statusBadge(status: BookStatus, compact = false): string {
  const compactClass = compact ? ' status-compact' : ''
  return `
    <span class="status-badge status-${escapeHtml(status)}${compactClass}">
      <span class="status-dot"></span>
      ${escapeHtml(BOOK_STATUS_LABELS[status])}
    </span>
  `
}

export function coverMarkup(
  book: { title: string; cover_url: string | null },
  extraClass = 'book-cover',
): string {
  const letter = escapeHtml(book.title.slice(0, 1).toUpperCase())
  const inner = book.cover_url
    ? `<img src="${escapeHtml(book.cover_url)}" alt="Cover of ${escapeHtml(book.title)}" />`
    : `<span class="cover-placeholder" aria-hidden="true">${letter}</span>`

  return `<div class="${extraClass}">${inner}</div>`
}

export function bookCard(book: Book, featured = false): string {
  const featuredClass = featured ? ' book-card-featured' : ''
  const notes =
    featured && book.notes
      ? `<p class="book-note-preview">${escapeHtml(book.notes)}</p>`
      : ''

  return `
    <a class="book-card${featuredClass}" href="${href({ name: 'book-detail', id: book.id })}">
      ${coverMarkup(book)}
      <div class="book-card-body">
        ${statusBadge(book.status, true)}
        <h3>${escapeHtml(book.title)}</h3>
        <p>${escapeHtml(book.author ?? 'Unknown author')}</p>
        ${notes}
      </div>
    </a>
  `
}

export function bookCardList(
  books: Book[],
  options: { featured?: boolean; gridClass?: string } = {},
): string {
  const gridClass = options.gridClass ?? 'book-grid library-grid'
  return `<div class="${gridClass}">${books.map((book) => bookCard(book, options.featured)).join('')}</div>`
}
