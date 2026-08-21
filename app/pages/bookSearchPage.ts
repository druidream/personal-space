import { coverMarkup } from '../components/bookCard.ts'
import { formHeader, type View } from '../components/layout.ts'
import { errorMessage, escapeHtml } from '../lib/html.ts'
import {
  BOOK_STATUSES,
  BOOK_STATUS_LABELS,
  isBookStatus,
  type Book,
  type BookStatus,
} from '../models/book.ts'
import {
  BookSearchError,
  bookInsertFromMetadata,
  compactIsbn,
  formatAuthors,
  type BookMetadata,
} from '../models/bookMetadata.ts'
import { createBook, listBooksByIsbn } from '../repositories/bookRepository.ts'
import { href, navigate } from '../router.ts'
import { searchBookByIsbn } from '../services/bookSearch.ts'

export function renderBookSearchPage(initialIsbn: string | null): View {
  return {
    title: 'Add book',
    html: `
      <div class="page-container search-page">
        <a class="back-link" href="${href({ name: 'books', status: null })}">← Back to bookshelf</a>
        ${formHeader({
          eyebrow: 'Look it up first',
          title: 'Add a book',
          description: 'Search by ISBN. Nothing is saved until you add it to your library.',
        })}
        <form class="book-form" data-isbn-search-form>
          <div class="form-section">
            <span class="form-section-number">01</span>
            <div class="form-section-fields">
              <label>
                ISBN
                <input
                  name="isbn"
                  data-isbn-input
                  value="${escapeHtml(initialIsbn ?? '')}"
                  placeholder="978-0-593-13520-4"
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  inputmode="text"
                  required
                />
              </label>
              <p class="form-hint muted">ISBN-10 or ISBN-13. Hyphens and spaces are optional.</p>
              <p class="form-error" data-search-error hidden aria-live="polite"></p>
            </div>
          </div>
          <div class="form-actions">
            <a class="button button-ghost" href="${href({ name: 'book-new', isbn: initialIsbn })}" data-manual-entry>Enter details manually</a>
            <button type="submit" class="button" data-isbn-submit>Search</button>
          </div>
        </form>
        <p class="muted" data-search-status hidden aria-live="polite"></p>
        <div data-search-result aria-live="polite"></div>
      </div>
    `,
    bind(root) {
      bindSearchPage(root, initialIsbn)
    },
  }
}

function bindSearchPage(root: HTMLElement, initialIsbn: string | null): void {
  const form = root.querySelector<HTMLFormElement>('[data-isbn-search-form]')
  const input = root.querySelector<HTMLInputElement>('[data-isbn-input]')
  const submit = root.querySelector<HTMLButtonElement>('[data-isbn-submit]')
  const errorEl = root.querySelector<HTMLElement>('[data-search-error]')
  const statusEl = root.querySelector<HTMLElement>('[data-search-status]')
  const resultEl = root.querySelector<HTMLElement>('[data-search-result]')
  const manualLink = root.querySelector<HTMLAnchorElement>('[data-manual-entry]')
  if (!form || !input || !submit || !errorEl || !statusEl || !resultEl) {
    return
  }

  const syncManualHref = (): void => {
    if (!manualLink) {
      return
    }
    manualLink.href = href({
      name: 'book-new',
      isbn: input.value.trim() || null,
    })
  }

  input.addEventListener('input', syncManualHref)

  const setError = (message: string | null): void => {
    if (!message) {
      errorEl.hidden = true
      errorEl.textContent = ''
      return
    }
    errorEl.textContent = message
    errorEl.hidden = false
  }

  const setLoading = (loading: boolean): void => {
    submit.disabled = loading
    submit.textContent = loading ? 'Searching…' : 'Search'
    input.disabled = loading
    if (loading) {
      setError(null)
      resultEl.innerHTML = ''
      statusEl.hidden = false
      statusEl.textContent = 'Looking up this ISBN…'
    } else {
      statusEl.hidden = true
      statusEl.textContent = ''
    }
  }

  const runSearch = async (isbn: string): Promise<void> => {
    setLoading(true)
    try {
      const metadata = await searchBookByIsbn(isbn)
      let existing: Book[] = []
      try {
        existing = await listBooksByIsbn(metadata.isbn13)
      } catch {
        existing = []
      }
      resultEl.innerHTML = resultMarkup(metadata, existing)
      bindResult(resultEl, metadata)
      resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    } catch (error) {
      const typedIsbn = compactIsbn(isbn) || isbn.trim()
      setError(searchErrorMessage(error))
      resultEl.innerHTML =
        error instanceof BookSearchError && error.code === 'not_found'
          ? `<p><a class="text-link" href="${href({ name: 'book-new', isbn: typedIsbn })}">Add this ISBN manually</a></p>`
          : ''
    } finally {
      setLoading(false)
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    void runSearch(input.value)
  })

  if (initialIsbn?.trim()) {
    void runSearch(initialIsbn)
  }
}

function bindResult(resultEl: HTMLElement, metadata: BookMetadata): void {
  const form = resultEl.querySelector<HTMLFormElement>('[data-add-book-form]')
  const errorEl = resultEl.querySelector<HTMLElement>('[data-add-error]')
  const submit = resultEl.querySelector<HTMLButtonElement>('[data-add-submit]')
  if (!form || !errorEl || !submit) {
    return
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    errorEl.hidden = true
    const statusValue = String(new FormData(form).get('status') ?? '')
    if (!isBookStatus(statusValue)) {
      errorEl.textContent = 'Choose a valid shelf.'
      errorEl.hidden = false
      return
    }

    submit.disabled = true
    submit.textContent = 'Adding…'

    void createBook(bookInsertFromMetadata(metadata, statusValue))
      .then((saved) => {
        navigate({ name: 'book-detail', id: saved.id })
      })
      .catch((error: unknown) => {
        submit.disabled = false
        submit.textContent = 'Add to library'
        errorEl.textContent = errorMessage(error)
        errorEl.hidden = false
      })
  })
}

function resultMarkup(metadata: BookMetadata, existing: Book[]): string {
  const subtitle = metadata.subtitle
    ? `<p class="detail-author">${escapeHtml(metadata.subtitle)}</p>`
    : ''
  const description = metadata.description
    ? `<p class="search-description">${escapeHtml(metadata.description)}</p>`
    : ''

  return `
    <article class="search-result">
      ${coverMarkup(metadata, 'detail-cover')}
      <div class="search-result-body">
        <span class="eyebrow">Catalog result</span>
        <h2>${escapeHtml(metadata.title)}</h2>
        ${subtitle}
        <dl class="book-metadata">
          <div>
            <dt>Author</dt>
            <dd>${escapeHtml(formatAuthors(metadata.authors))}</dd>
          </div>
          <div>
            <dt>ISBN-13</dt>
            <dd>${escapeHtml(metadata.isbn13)}</dd>
          </div>
          ${metaItem('ISBN-10', metadata.isbn10)}
          ${metaItem('Publisher', metadata.publisher)}
          ${metaItem('Published', metadata.published_date)}
          ${metaItem('Pages', metadata.page_count != null ? String(metadata.page_count) : null)}
          ${metaItem('Language', metadata.language)}
          ${metaItem('Categories', metadata.categories.join(', ') || null)}
        </dl>
        ${description}
        ${existingBooksNotice(existing)}
        <form class="search-add-form" data-add-book-form>
          <label>
            Shelf
            <select name="status">${statusOptions('want_to_read')}</select>
          </label>
          <p class="form-error" data-add-error hidden></p>
          <div class="form-actions">
            <button type="submit" class="button" data-add-submit>Add to library</button>
          </div>
        </form>
      </div>
    </article>
  `
}

function existingBooksNotice(existing: Book[]): string {
  if (existing.length === 0) {
    return ''
  }

  const links = existing
    .map(
      (book) =>
        `<a class="text-link" href="${href({ name: 'book-detail', id: book.id })}">${escapeHtml(book.title)}</a>`,
    )
    .join(', ')

  return `<p class="notice">Already in your library: ${links}. You can still add another copy.</p>`
}

function metaItem(label: string, value: string | null): string {
  if (!value) {
    return ''
  }

  return `
    <div>
      <dt>${escapeHtml(label)}</dt>
      <dd>${escapeHtml(value)}</dd>
    </div>
  `
}

function statusOptions(selected: BookStatus): string {
  return BOOK_STATUSES.map((status) => {
    const isSelected = status === selected ? 'selected' : ''
    return `<option value="${status}" ${isSelected}>${escapeHtml(BOOK_STATUS_LABELS[status])}</option>`
  }).join('')
}

function searchErrorMessage(error: unknown): string {
  if (error instanceof BookSearchError) {
    if (error.code === 'not_found') {
      return `${error.message} You can add it manually.`
    }
    return error.message
  }

  return errorMessage(error)
}
