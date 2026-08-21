import type { Book, BookInsert, BookStatus, BookUpdate } from '../models/book.ts'
import { getSupabase } from '../services/supabase.ts'

const TABLE = 'books'

export async function listBooks(status?: BookStatus): Promise<Book[]> {
  let query = getSupabase()
    .from(TABLE)
    .select('*')
    .order('created_at', { ascending: false })

  if (status) {
    query = query.eq('status', status)
  }

  const { data, error } = await query
  if (error) {
    throw error
  }

  return data
}

export async function getBook(id: string): Promise<Book | null> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    throw error
  }

  return data
}

export async function listCurrentlyReading(): Promise<Book[]> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .select('*')
    .eq('status', 'reading')
    .order('started_at', { ascending: false, nullsFirst: false })

  if (error) {
    throw error
  }

  return data
}

export async function listRecentlyFinished(limit: number): Promise<Book[]> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .select('*')
    .eq('status', 'finished')
    .order('finished_at', { ascending: false, nullsFirst: false })
    .limit(limit)

  if (error) {
    throw error
  }

  return data
}

export async function listBooksByIsbn(isbn: string): Promise<Book[]> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .select('*')
    .eq('isbn', isbn)
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }

  return data
}

export async function createBook(input: BookInsert): Promise<Book> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .insert(input)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function updateBook(id: string, input: BookUpdate): Promise<Book> {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .update(input)
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}
