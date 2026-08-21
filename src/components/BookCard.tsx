import type { Book } from '../models/book';
import { StatusBadge } from './StatusBadge';

type BookCardProps = {
  book: Book;
  featured?: boolean;
};

export function BookCard({ book, featured = false }: BookCardProps) {
  return (
    <a className={`book-card${featured ? ' book-card-featured' : ''}`} href={`/books/${book.id}`}>
      <div className="book-cover">
        {book.coverUrl ? (
          <img src={book.coverUrl} alt={`Cover of ${book.title}`} />
        ) : (
          <span className="cover-placeholder">{book.title.slice(0, 1).toUpperCase()}</span>
        )}
      </div>
      <div className="book-card-body">
        <StatusBadge status={book.status} compact />
        <h3>{book.title}</h3>
        <p>{book.author || 'Unknown author'}</p>
        {featured && book.notes && <p className="book-note-preview">{book.notes}</p>}
      </div>
    </a>
  );
}