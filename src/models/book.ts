export const BOOK_STATUSES = ['Want to Read', 'Reading', 'Finished'] as const;

export type BookStatus = (typeof BOOK_STATUSES)[number];

export type Book = {
  id: string;
  title: string;
  author: string | null;
  coverUrl: string | null;
  isbn: string | null;
  status: BookStatus;
  rating: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BookInput = Omit<
  Book,
  'id' | 'createdAt' | 'updatedAt'
>;

export const isBookStatus = (value: string): value is BookStatus =>
  BOOK_STATUSES.includes(value as BookStatus);

export const formatBookDate = (date: string | null) => {
  if (!date) return 'Not recorded';
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`));
};