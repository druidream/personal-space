import { notice, pageHeader, type View } from '../components/layout.ts'
import { errorMessage, escapeHtml } from '../lib/html.ts'
import {
  BOOK_STATUSES,
  BOOK_STATUS_LABELS,
  isBookStatus,
  type Book,
  type BookInsert,
  type BookStatus,
  type BookUpdate,
} from '../models/book.ts'
import { createBook, getBook, updateBook } from '../repositories/bookRepository.ts'
import { href, navigate } from '../router.ts'

function emptyToNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

function parseRating(value: string): number | null {
  if (value === '') {
    return null
  }

  const rating = Number(value)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Rating must be a whole number from 1 to 5.')
  }

  return rating
}

function readForm(form: HTMLFormElement): BookInsert {
  const data = new FormData(form)
  const title = String(data.get('title') ?? '').trim()
  const statusValue = String(data.get('status') ?? '')

  if (!title) {
    throw new Error('Title is required.')
  }

  if (!isBookStatus(statusValue)) {
    throw new Error('Choose a valid status.')
  }

  const startedAt = emptyToNull(String(data.get('started_at') ?? ''))
  const finishedAt = emptyToNull(String(data.get('finished_at') ?? ''))

  if (startedAt && finishedAt && finishedAt < startedAt) {
    throw new Error('Finished date cannot be before the start date.')
  }

  return {
    title,
    author: emptyToNull(String(data.get('author') ?? '')),
    isbn: emptyToNull(String(data.get('isbn') ?? '')),
    cover_url: emptyToNull(String(data.get('cover_url') ?? '')),
    status: statusValue,
    rating: parseRating(String(data.get('rating') ?? '')),
    notes: emptyToNull(String(data.get('notes') ?? '')),
    started_at: startedAt,
    finished_at: finishedAt,
  }
}

function statusOptions(selected: BookStatus): string {
  return BOOK_STATUSES.map((status) => {
    const isSelected = status === selected ? 'selected' : ''
    return `<option value="${status}" ${isSelected}>${escapeHtml(BOOK_STATUS_LABELS[status])}</option>`
  }).join('')
}

function ratingOptions(selected: number | null): string {
  const blank = selected == null ? 'selected' : ''
  const numbers = [1, 2, 3, 4, 5]
    .map((value) => {
      const isSelected = selected === value ? 'selected' : ''
      return `<option value="${value}" ${isSelected}>${value}</option>`
    })
    .join('')

  return `<option value="" ${blank}>Unrated</option>${numbers}`
}

function formMarkup(book: Book | null, isbnPrefill = ''): string {
  const status = book?.status ?? 'want_to_read'

  return `
    <form class="stack-form" data-book-form>
      <label>
        Title
        <input name="title" required value="${escapeHtml(book?.title ?? '')}" />
      </label>
      <label>
        Author
        <input name="author" value="${escapeHtml(book?.author ?? '')}" />
      </label>
      <label>
        Cover URL
        <input name="cover_url" type="url" value="${escapeHtml(book?.cover_url ?? '')}" />
      </label>
      <label>
        ISBN
        <input name="isbn" value="${escapeHtml(book?.isbn ?? isbnPrefill)}" />
      </label>
      <label>
        Status
        <select name="status">${statusOptions(status)}</select>
      </label>
      <label>
        Rating
        <select name="rating">${ratingOptions(book?.rating ?? null)}</select>
      </label>
      <label>
        Started
        <input name="started_at" type="date" value="${escapeHtml(book?.started_at ?? '')}" />
      </label>
      <label>
        Finished
        <input name="finished_at" type="date" value="${escapeHtml(book?.finished_at ?? '')}" />
      </label>
      <label>
        Notes
        <textarea name="notes" rows="8">${escapeHtml(book?.notes ?? '')}</textarea>
      </label>
      <p class="form-error" data-form-error hidden></p>
      <div class="page-actions">
        <button type="submit" class="button">${book ? 'Save changes' : 'Add book'}</button>
        <a href="${book ? href({ name: 'book-detail', id: book.id }) : href({ name: 'books', status: null })}">Cancel</a>
      </div>
    </form>
  `
}

function bindForm(
  root: HTMLElement,
  save: (values: BookInsert) => Promise<Book>,
): void {
  const form = root.querySelector<HTMLFormElement>('[data-book-form]')
  const errorEl = root.querySelector<HTMLElement>('[data-form-error]')
  if (!form || !errorEl) {
    return
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    errorEl.hidden = true

    void (async () => {
      try {
        const values = readForm(form)
        const saved = await save(values)
        navigate({ name: 'book-detail', id: saved.id })
      } catch (error) {
        errorEl.textContent = errorMessage(error)
        errorEl.hidden = false
      }
    })()
  })
}

export async function renderBookCreatePage(isbnPrefill: string | null = null): Promise<View> {
  const isbn = isbnPrefill?.trim() ?? ''

  return {
    title: 'Add book',
    html: `
      ${pageHeader(
        'Add book',
        `<a href="${href({ name: 'book-search', isbn: isbn || null })}">Search by ISBN</a>`,
      )}
      <p class="muted">Fill in the details yourself, or look the book up by ISBN first.</p>
      ${formMarkup(null, isbn)}
    `,
    bind(root) {
      bindForm(root, (values) => createBook(values))
    },
  }
}

export async function renderBookEditPage(id: string): Promise<View> {
  try {
    const book = await getBook(id)

    if (!book) {
      return {
        title: 'Book not found',
        html: `
          ${pageHeader('Book not found')}
          <p class="empty">That book is not in the archive.</p>
        `,
      }
    }

    return {
      title: `Edit ${book.title}`,
      html: `
        ${pageHeader(`Edit ${book.title}`)}
        ${formMarkup(book)}
      `,
      bind(root) {
        bindForm(root, (values) => {
          const patch: BookUpdate = values
          return updateBook(id, patch)
        })
      },
    }
  } catch (error) {
    return {
      title: 'Edit book',
      html: `
        ${pageHeader('Edit book')}
        ${notice(errorMessage(error), 'error')}
      `,
    }
  }
}
