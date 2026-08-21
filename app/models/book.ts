import type { Database } from '../types/database.types.ts'

/** Personal reading record. Catalog lookups live in `bookMetadata.ts`. */

export type Book = Database['public']['Tables']['books']['Row']
export type BookInsert = Database['public']['Tables']['books']['Insert']
export type BookUpdate = Database['public']['Tables']['books']['Update']
export type BookStatus = Database['public']['Enums']['book_status']

export const BOOK_STATUSES: BookStatus[] = [
  'want_to_read',
  'reading',
  'finished',
]

export const BOOK_STATUS_LABELS: Record<BookStatus, string> = {
  want_to_read: 'Want to Read',
  reading: 'Reading',
  finished: 'Finished',
}

export function isBookStatus(value: string): value is BookStatus {
  return (BOOK_STATUSES as string[]).includes(value)
}
