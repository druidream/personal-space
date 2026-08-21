import { bookCardList } from '../components/bookCard.ts'
import { emptyState } from '../components/emptyState.ts'
import { notice, pageIntro, type View } from '../components/layout.ts'
import { errorMessage } from '../lib/html.ts'
import {
  BOOK_STATUSES,
  BOOK_STATUS_LABELS,
  type Book,
  type BookStatus,
} from '../models/book.ts'
import { listBooks } from '../repositories/bookRepository.ts'
import { href } from '../router.ts'

function filterLink(
  books: Book[],
  current: BookStatus | null,
  status: BookStatus | null,
): string {
  const label = status ? BOOK_STATUS_LABELS[status] : 'All'
  const count = status
    ? books.filter((book) => book.status === status).length
    : books.length
  const active = current === status ? ' filter-active' : ''

  return `
    <a class="filter-button${active}" href="${href({ name: 'books', status })}">
      ${label}
      <span>${count}</span>
    </a>
  `
}

export async function renderBooksPage(status: BookStatus | null): Promise<View> {
  try {
    const books = await listBooks()
    const filtered = status
      ? books.filter((book) => book.status === status)
      : books
    const filters = [
      filterLink(books, status, null),
      ...BOOK_STATUSES.map((value) => filterLink(books, status, value)),
    ].join('')

    const emptyEyebrow = status ? BOOK_STATUS_LABELS[status] : 'An open shelf'
    const emptyTitle = status
      ? `No ${BOOK_STATUS_LABELS[status].toLowerCase()} books.`
      : 'No books in the archive yet.'

    return {
      title: 'Books',
      html: `
        <div class="page-container books-page">
          ${pageIntro({
            eyebrow: 'The library',
            title: 'Bookshelf',
            description: 'A record of the books that have found their way here.',
            actions: `<a class="button" href="${href({ name: 'book-search' })}"><span>+</span> Add a book</a>`,
          })}
          <div class="filter-row" role="navigation" aria-label="Filter by status">${filters}</div>
          ${
            filtered.length === 0
              ? emptyState({
                  eyebrow: emptyEyebrow,
                  title: emptyTitle,
                  description:
                    'Add your first book to start building this small corner of the archive.',
                  actionHref: href({ name: 'book-search' }),
                  actionLabel: 'Add a book',
                })
              : bookCardList(filtered)
          }
        </div>
      `,
    }
  } catch (error) {
    return {
      title: 'Books',
      html: `
        <div class="page-container books-page">
          ${pageIntro({
            eyebrow: 'The library',
            title: 'Bookshelf',
          })}
          ${notice(errorMessage(error), 'error')}
        </div>
      `,
    }
  }
}
