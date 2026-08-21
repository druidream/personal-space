import { BOOK_STATUS_LABELS, type Book, type BookStatus } from '../models/book.ts'
import { escapeHtml } from '../lib/html.ts'
import { href } from '../router.ts'

export function statusBadge(status: BookStatus): string {
  return `<span class="badge badge-${escapeHtml(status)}">${escapeHtml(BOOK_STATUS_LABELS[status])}</span>`
}

export function coverMarkup(
  book: { title: string; cover_url: string | null },
  extraClass = '',
): string {
  const classes = extraClass ? `cover ${extraClass}` : 'cover'

  if (book.cover_url) {
    return `<img class="${classes}" src="${escapeHtml(book.cover_url)}" alt="" />`
  }

  return `<div class="${classes} cover-fallback" aria-hidden="true">${escapeHtml(book.title.slice(0, 1))}</div>`
}

export function bookCard(book: Book): string {
  return `
    <a class="book-card" href="${href({ name: 'book-detail', id: book.id })}">
      ${coverMarkup(book)}
      <div class="book-card-body">
        <h3>${escapeHtml(book.title)}</h3>
        <p class="muted">${escapeHtml(book.author ?? 'Unknown author')}</p>
        ${statusBadge(book.status)}
      </div>
    </a>
  `
}

export function bookCardList(books: Book[]): string {
  if (books.length === 0) {
    return `<p class="empty">Nothing here yet.</p>`
  }

  return `<div class="book-grid">${books.map(bookCard).join('')}</div>`
}
