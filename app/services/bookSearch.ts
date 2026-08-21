import {
  BOOK_SEARCH_MESSAGES,
  BookSearchError,
  looksLikeIsbn,
  parseBookMetadata,
  type BookMetadata,
  type BookSearchErrorCode,
} from '../models/bookMetadata.ts'
import { getSupabase } from './supabase.ts'

const FUNCTION_NAME = 'search-book'

/**
 * Look up catalog metadata for an ISBN through the backend Edge Function.
 *
 * Callers (typed search, barcode scan, camera recognition) should pass the
 * raw ISBN string here. This module does not talk to external book providers.
 */
export async function searchBookByIsbn(isbn: string): Promise<BookMetadata> {
  const trimmed = isbn.trim()
  if (!trimmed || !looksLikeIsbn(trimmed)) {
    throw new BookSearchError('invalid_isbn', BOOK_SEARCH_MESSAGES.invalid_isbn)
  }

  const { data, error } = await getSupabase().functions.invoke(FUNCTION_NAME, {
    body: { isbn: trimmed },
  })

  if (error) {
    throw await errorFromInvoke(error)
  }

  const book = parseSuccess(data)
  if (!book) {
    throw new BookSearchError('lookup_failed', BOOK_SEARCH_MESSAGES.lookup_failed)
  }

  return book
}

function parseSuccess(data: unknown): BookMetadata | null {
  if (!data || typeof data !== 'object' || !('book' in data)) {
    return null
  }

  return parseBookMetadata((data as { book: unknown }).book)
}

async function errorFromInvoke(error: unknown): Promise<BookSearchError> {
  const payload = await readErrorPayload(error)
  const parsed = parseApiError(payload)
  if (parsed) {
    return parsed
  }

  return new BookSearchError('unavailable', BOOK_SEARCH_MESSAGES.unavailable)
}

function parseApiError(payload: unknown): BookSearchError | null {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) {
    return null
  }

  const body = (payload as { error: unknown }).error
  if (!body || typeof body !== 'object') {
    return null
  }

  const { code, message } = body as { code?: unknown; message?: unknown }
  if (typeof code !== 'string' || !isSearchErrorCode(code)) {
    return null
  }

  const text =
    typeof message === 'string' && message.trim()
      ? message.trim()
      : BOOK_SEARCH_MESSAGES[code]

  return new BookSearchError(code, text)
}

function isSearchErrorCode(value: string): value is BookSearchErrorCode {
  return Object.hasOwn(BOOK_SEARCH_MESSAGES, value)
}

async function readErrorPayload(error: unknown): Promise<unknown> {
  if (!error || typeof error !== 'object' || !('context' in error)) {
    return null
  }

  const context = (error as { context: unknown }).context
  if (
    context &&
    typeof context === 'object' &&
    'json' in context &&
    typeof context.json === 'function'
  ) {
    try {
      return await (context as { json: () => Promise<unknown> }).json()
    } catch {
      return null
    }
  }

  return context
}
