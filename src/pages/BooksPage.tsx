import { useMemo, useState } from 'react';
import type { Book, BookStatus } from '../models/book';
import { BOOK_STATUSES } from '../models/book';
import { BookCard } from '../components/BookCard';
import { EmptyState } from '../components/EmptyState';

type BooksPageProps = {
  books: Book[];
  error: string | null;
};

export function BooksPage({ books, error }: BooksPageProps) {
  const queryStatus = new URLSearchParams(window.location.search).get('status');
  const [activeFilter, setActiveFilter] = useState<BookStatus | 'All'>(
    queryStatus && BOOK_STATUSES.includes(queryStatus as BookStatus) ? queryStatus as BookStatus : 'All',
  );
  const filteredBooks = useMemo(
    () => activeFilter === 'All' ? books : books.filter((book) => book.status === activeFilter),
    [activeFilter, books],
  );

  return (
    <div className="page-container books-page">
      <section className="page-intro">
        <div>
          <span className="eyebrow">The library</span>
          <h1>Bookshelf</h1>
          <p>A record of the books that have found their way here.</p>
        </div>
        <a className="button button-primary" href="/books/new"><span>+</span> Add a book</a>
      </section>

      {error && <div className="error-notice">{error}</div>}

      <div className="filter-row" role="group" aria-label="Filter books by status">
        {(['All', ...BOOK_STATUSES] as const).map((filter) => (
          <button
            className={activeFilter === filter ? 'filter-button filter-active' : 'filter-button'}
            key={filter}
            type="button"
            onClick={() => setActiveFilter(filter)}
          >
            {filter}
            <span>{filter === 'All' ? books.length : books.filter((book) => book.status === filter).length}</span>
          </button>
        ))}
      </div>

      {filteredBooks.length > 0 ? (
        <div className="library-grid">
          {filteredBooks.map((book) => <BookCard book={book} key={book.id} />)}
        </div>
      ) : (
        <EmptyState
          eyebrow={activeFilter === 'All' ? 'An open shelf' : activeFilter}
          title={activeFilter === 'All' ? 'No books in the archive yet.' : `No ${activeFilter.toLowerCase()} books.`}
          description="Add your first book to start building this small corner of the archive."
          actionHref="/books/new"
          actionLabel="Add a book"
        />
      )}
    </div>
  );
}