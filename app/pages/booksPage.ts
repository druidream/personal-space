import { bookCardList } from '../components/bookCard.ts'
import { notice, pageHeader, type View } from '../components/layout.ts'
import { errorMessage } from '../lib/html.ts'
import {
  BOOK_STATUSES,
  BOOK_STATUS_LABELS,
  type BookStatus,
} from '../models/book.ts'
import { listBooks } from '../repositories/bookRepository.ts'
import { href } from '../router.ts'

function filterLink(current: BookStatus | null, status: BookStatus | null): string {
  const label = status ? BOOK_STATUS_LABELS[status] : 'All'
  const active = current === status
  return `<a class="chip ${active ? 'chip-active' : ''}" href="${href({ name: 'books', status })}">${label}</a>`
}

export async function renderBooksPage(status: BookStatus | null): Promise<View> {
  try {
    const books = await listBooks(status ?? undefined)
    const filters = [
      filterLink(status, null),
      ...BOOK_STATUSES.map((value) => filterLink(status, value)),
    ].join('')

    return {
      title: 'Books',
      html: `
        ${pageHeader(
          'Books',
          `<a class="button" href="${href({ name: 'book-search' })}">Add book</a>`,
        )}
        <div class="chip-row" role="navigation" aria-label="Filter by status">${filters}</div>
        ${
          books.length === 0
            ? `<p class="empty">No books in this shelf yet.</p>`
            : bookCardList(books)
        }
      `,
    }
  } catch (error) {
    return {
      title: 'Books',
      html: `
        ${pageHeader('Books')}
        ${notice(errorMessage(error), 'error')}
      `,
    }
  }
}
