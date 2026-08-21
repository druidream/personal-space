import type { BookInsert, BookStatus } from './book.ts'

/**
 * Normalized catalog record from the backend ISBN search.
 * This is external bibliographic data, not a personal library row.
 */
export type BookMetadata = {
  isbn13: string
  isbn10: string | null
  title: string
  subtitle: string | null
  authors: string[]
  publisher: string | null
  published_date: string | null
  description: string | null
  page_count: number | null
  language: string | null
  cover_url: string | null
  categories: string[]
}

export type BookSearchErrorCode =
  | 'invalid_isbn'
  | 'unauthorized'
  | 'not_found'
  | 'lookup_failed'
  | 'unavailable'

export class BookSearchError extends Error {
  readonly code: BookSearchErrorCode

  constructor(code: BookSearchErrorCode, message: string) {
    super(message)
    this.name = 'BookSearchError'
    this.code = code
  }
}

export const BOOK_SEARCH_MESSAGES: Record<BookSearchErrorCode, string> = {
  invalid_isbn: 'Provide a valid ISBN-10 or ISBN-13. Hyphens and spaces are fine.',
  unauthorized: 'Sign in to search books.',
  not_found: 'No book found for this ISBN.',
  lookup_failed: 'Book lookup is temporarily unavailable. Try again in a moment.',
  unavailable: 'Could not reach the book search service.',
}

export function compactIsbn(input: string): string {
  return input.replace(/[-–—\s]/g, '').toUpperCase()
}

export function looksLikeIsbn(input: string): boolean {
  const compact = compactIsbn(input)
  return /^[0-9]{9}[0-9X]$/.test(compact) || /^[0-9]{13}$/.test(compact)
}

export function formatAuthors(authors: string[]): string {
  const names = authors.map((name) => name.trim()).filter(Boolean)
  return names.length > 0 ? names.join(', ') : 'Unknown author'
}

/**
 * Copy catalog fields into a personal `books` insert.
 * Does not write notes, dates, or rating — those belong to the reader.
 */
export function bookInsertFromMetadata(
  metadata: BookMetadata,
  status: BookStatus = 'want_to_read',
): BookInsert {
  const author = formatAuthors(metadata.authors)

  return {
    title: metadata.title,
    author: author === 'Unknown author' ? null : author,
    isbn: metadata.isbn13,
    cover_url: metadata.cover_url,
    status,
  }
}

export function parseBookMetadata(value: unknown): BookMetadata | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const row = value as Record<string, unknown>
  if (typeof row.isbn13 !== 'string' || !row.isbn13.trim()) {
    return null
  }
  if (typeof row.title !== 'string' || !row.title.trim()) {
    return null
  }

  return {
    isbn13: row.isbn13.trim(),
    isbn10: nullableString(row.isbn10),
    title: row.title.trim(),
    subtitle: nullableString(row.subtitle),
    authors: stringArray(row.authors),
    publisher: nullableString(row.publisher),
    published_date: nullableString(row.published_date),
    description: nullableString(row.description),
    page_count: nullablePositiveInt(row.page_count),
    language: nullableString(row.language),
    cover_url: nullableString(row.cover_url),
    categories: stringArray(row.categories),
  }
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter(
    (item): item is string => typeof item === 'string' && item.trim() !== '',
  )
}

function nullablePositiveInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.trunc(value)
    : null
}
