import type { Book } from '../models/book';
import { BookCard } from '../components/BookCard';
import { EmptyState } from '../components/EmptyState';
import { isSupabaseConfigured } from '../services/supabase';

type HomePageProps = {
  books: Book[];
  error: string | null;
};

export function HomePage({ books, error }: HomePageProps) {
  const reading = books.filter((book) => book.status === 'Reading');
  const finished = books.filter((book) => book.status === 'Finished').slice(0, 3);

  return (
    <div className="page-container home-page">
      <section className="hero-section">
        <div className="hero-copy">
          <span className="eyebrow">A personal archive</span>
          <h1>A quiet place for the things worth keeping.</h1>
          <p>
            Books I want to read, ideas I want to remember, and small records of a life in progress.
          </p>
        </div>
        <div className="hero-orbit" aria-hidden="true">
          <span className="orbit-ring orbit-ring-one" />
          <span className="orbit-ring orbit-ring-two" />
          <span className="orbit-dot" />
          <span className="orbit-label">est. 2026</span>
        </div>
      </section>

      {!isSupabaseConfigured && (
        <div className="setup-notice">
          <span className="notice-icon">!</span>
          <div>
            <strong>Connect your archive</strong>
            <p>Add the Supabase environment variables to load and save your books.</p>
          </div>
          <a href="/books">View library</a>
        </div>
      )}
      {error && <div className="error-notice">{error}</div>}

      <section className="content-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">The current chapter</span>
            <h2>Currently reading</h2>
          </div>
          <a href="/books?status=Reading" className="text-link">See all <span>↗</span></a>
        </div>
        {reading.length > 0 ? (
          <div className="book-grid book-grid-reading">
            {reading.map((book) => <BookCard book={book} featured key={book.id} />)}
          </div>
        ) : (
          <EmptyState
            eyebrow="A blank page"
            title="Nothing open right now."
            description="When a new book finds its way in, it will appear here."
            actionHref="/books/new"
            actionLabel="Add a book"
          />
        )}
      </section>

      <section className="content-section section-divider">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Recently closed</span>
            <h2>Finished lately</h2>
          </div>
          <a href="/books?status=Finished" className="text-link">Browse finished <span>↗</span></a>
        </div>
        {finished.length > 0 ? (
          <div className="book-grid book-grid-finished">
            {finished.map((book) => <BookCard book={book} key={book.id} />)}
          </div>
        ) : (
          <EmptyState
            eyebrow="Room to remember"
            title="Your finished books will live here."
            description="A small shelf for stories, ideas, and the marks they leave behind."
          />
        )}
      </section>
    </div>
  );
}