import type { Book, BookInput, BookStatus } from '../models/book';
import { isBookStatus } from '../models/book';
import { supabase } from '../services/supabase';
import type { Database } from '../types/database.types';

type BookRow = {
  id: string;
  title: string;
  author: string | null;
  cover_url: string | null;
  isbn: string | null;
  status: string;
  rating: number | null;
  started_at: string | null;
  finished_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

const integrationError = () =>
  new Error(
    'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment.',
  );

const toBook = (row: BookRow): Book => ({
  id: row.id,
  title: row.title,
  author: row.author,
  coverUrl: row.cover_url,
  isbn: row.isbn,
  status: isBookStatus(row.status) ? row.status : 'Want to Read',
  rating: row.rating,
  startedAt: row.started_at,
  finishedAt: row.finished_at,
  notes: row.notes,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const toRow = (input: BookInput) => ({
  title: input.title,
  author: input.author,
  cover_url: input.coverUrl,
  isbn: input.isbn,
  status: input.status,
  rating: input.rating,
  started_at: input.startedAt,
  finished_at: input.finishedAt,
  notes: input.notes,
});

const toUpdateRow = (input: Partial<BookInput>): Database['public']['Tables']['books']['Update'] => {
  const row: Database['public']['Tables']['books']['Update'] = {};
  if (input.title !== undefined) row.title = input.title;
  if (input.author !== undefined) row.author = input.author;
  if (input.coverUrl !== undefined) row.cover_url = input.coverUrl;
  if (input.isbn !== undefined) row.isbn = input.isbn;
  if (input.status !== undefined) row.status = input.status;
  if (input.rating !== undefined) row.rating = input.rating;
  if (input.startedAt !== undefined) row.started_at = input.startedAt;
  if (input.finishedAt !== undefined) row.finished_at = input.finishedAt;
  if (input.notes !== undefined) row.notes = input.notes;
  return row;
};

export const bookRepository = {
  async list(status?: BookStatus): Promise<Book[]> {
    if (!supabase) throw integrationError();

    let query = supabase
      .from('books')
      .select('*')
      .order('updated_at', { ascending: false });

    if (status) query = query.eq('status', status);

    const { data, error } = await query;
    if (error) throw error;
    return (data as BookRow[]).map(toBook);
  },

  async getById(id: string): Promise<Book> {
    if (!supabase) throw integrationError();

    const { data, error } = await supabase
      .from('books')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return toBook(data as BookRow);
  },

  async create(input: BookInput): Promise<Book> {
    if (!supabase) throw integrationError();

    const { data, error } = await supabase
      .from('books')
      .insert(toRow(input))
      .select()
      .single();

    if (error) throw error;
    return toBook(data as BookRow);
  },

  async update(id: string, input: Partial<BookInput>): Promise<Book> {
    if (!supabase) throw integrationError();

    const { data, error } = await supabase
      .from('books')
      .update(toUpdateRow(input))
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return toBook(data as BookRow);
  },
};