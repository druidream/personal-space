import { coverMarkup, statusBadge } from '../components/bookCard.ts'
import { notice, pageHeader, type View } from '../components/layout.ts'
import { formatDate, formatRating } from '../lib/format.ts'
import { errorMessage, escapeHtml } from '../lib/html.ts'
import { getBook } from '../repositories/bookRepository.ts'
import { href } from '../router.ts'

export async function renderBookDetailPage(id: string): Promise<View> {
  try {
    const book = await getBook(id)

    if (!book) {
      return {
        title: 'Book not found',
        html: `
          ${pageHeader('Book not found')}
          <p class="empty">That book is not in the archive.</p>
          <p><a href="${href({ name: 'books', status: null })}">Back to books</a></p>
        `,
      }
    }

    const notes = book.notes
      ? `<div class="notes">${escapeHtml(book.notes)}</div>`
      : `<p class="empty">No notes yet.</p>`

    return {
      title: book.title,
      html: `
        ${pageHeader(
          book.title,
          `<a class="button" href="${href({ name: 'book-edit', id: book.id })}">Edit</a>`,
        )}
        <article class="book-detail">
          ${coverMarkup(book, 'cover-large')}
          <dl class="meta">
            <div>
              <dt>Author</dt>
              <dd>${escapeHtml(book.author ?? '—')}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>${statusBadge(book.status)}</dd>
            </div>
            <div>
              <dt>ISBN</dt>
              <dd>${escapeHtml(book.isbn ?? '—')}</dd>
            </div>
            <div>
              <dt>Rating</dt>
              <dd>${escapeHtml(formatRating(book.rating))}</dd>
            </div>
            <div>
              <dt>Started</dt>
              <dd>${escapeHtml(formatDate(book.started_at))}</dd>
            </div>
            <div>
              <dt>Finished</dt>
              <dd>${escapeHtml(formatDate(book.finished_at))}</dd>
            </div>
          </dl>
        </article>
        <section>
          <h2>Notes</h2>
          ${notes}
        </section>
        <p><a href="${href({ name: 'books', status: null })}">Back to books</a></p>
      `,
    }
  } catch (error) {
    return {
      title: 'Book',
      html: `
        ${pageHeader('Book')}
        ${notice(errorMessage(error), 'error')}
      `,
    }
  }
}
