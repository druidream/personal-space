import type { Book } from '../models/book';
import { formatBookDate } from '../models/book';
import { StatusBadge } from '../components/StatusBadge';

type BookDetailPageProps = {
  book: Book | null;
  loading: boolean;
  error: string | null;
};

export function BookDetailPage({ book, loading, error }: BookDetailPageProps) {
  if (loading) return <div className="page-container loading-state">Opening this page…</div>;
  if (error || !book) {
    return (
      <div className="page-container not-found-state">
        <span className="eyebrow">404 / Not found</span>
        <h1>This page is missing.</h1>
        <p>{error || 'The book may have moved to another shelf.'}</p>
        <a className="button button-secondary" href="/books">Back to bookshelf</a>
      </div>
    );
  }

  return (
    <div className="page-container detail-page">
      <a href="/books" className="back-link">← Back to bookshelf</a>
      <section className="detail-layout">
        <div className="detail-cover">
          {book.coverUrl ? <img src={book.coverUrl} alt={`Cover of ${book.title}`} /> : <span>{book.title.slice(0, 1).toUpperCase()}</span>}
        </div>
        <div className="detail-content">
          <StatusBadge status={book.status} />
          <h1>{book.title}</h1>
          <p className="detail-author">{book.author || 'Unknown author'}</p>
          <div className="detail-actions">
            <a className="button button-primary" href={`/books/${book.id}/edit`}>Edit book</a>
          </div>
          <dl className="book-metadata">
            <div><dt>Rating</dt><dd>{book.rating ? `${'★'.repeat(book.rating)}${'☆'.repeat(5 - book.rating)}` : 'Not rated'}</dd></div>
            <div><dt>ISBN</dt><dd>{book.isbn || 'Not recorded'}</dd></div>
            <div><dt>Started</dt><dd>{formatBookDate(book.startedAt)}</dd></div>
            <div><dt>Finished</dt><dd>{formatBookDate(book.finishedAt)}</dd></div>
          </dl>
          <div className="notes-block">
            <span className="eyebrow">Reading notes</span>
            {book.notes ? <p>{book.notes}</p> : <p className="muted-copy">No notes yet. The page is waiting for your thoughts.</p>}
          </div>
        </div>
      </section>
    </div>
  );
}