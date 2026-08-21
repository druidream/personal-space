import { coverMarkup, statusBadge } from '../components/bookCard.ts'
import { notice, type View } from '../components/layout.ts'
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
          <div class="page-container not-found-state">
            <span class="eyebrow">404 / Not found</span>
            <h1>This page is missing.</h1>
            <p>The book may have moved to another shelf.</p>
            <a class="button button-secondary" href="${href({ name: 'books', status: null })}">Back to bookshelf</a>
          </div>
        `,
      }
    }

    const notes = book.notes
      ? `<p>${escapeHtml(book.notes)}</p>`
      : `<p class="muted-copy">No notes yet. The page is waiting for your thoughts.</p>`

    return {
      title: book.title,
      html: `
        <div class="page-container detail-page">
          <a href="${href({ name: 'books', status: null })}" class="back-link">← Back to bookshelf</a>
          <section class="detail-layout">
            ${coverMarkup(book, 'detail-cover')}
            <div class="detail-content">
              ${statusBadge(book.status)}
              <h1>${escapeHtml(book.title)}</h1>
              <p class="detail-author">${escapeHtml(book.author ?? 'Unknown author')}</p>
              <div class="detail-actions">
                <a class="button" href="${href({ name: 'book-edit', id: book.id })}">Edit book</a>
              </div>
              <dl class="book-metadata">
                <div>
                  <dt>Rating</dt>
                  <dd>${escapeHtml(formatRating(book.rating))}</dd>
                </div>
                <div>
                  <dt>ISBN</dt>
                  <dd>${escapeHtml(book.isbn ?? 'Not recorded')}</dd>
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
              <div class="notes-block">
                <span class="eyebrow">Reading notes</span>
                ${notes}
              </div>
            </div>
          </section>
        </div>
      `,
    }
  } catch (error) {
    return {
      title: 'Book',
      html: `
        <div class="page-container not-found-state">
          <span class="eyebrow">Unable to open</span>
          <h1>This page could not load.</h1>
          ${notice(errorMessage(error), 'error')}
        </div>
      `,
    }
  }
}
