import { useState, type FormEvent } from 'react';
import type { Book, BookInput } from '../models/book';
import { BOOK_STATUSES } from '../models/book';

type BookFormPageProps = {
  book: Book | null;
  loading: boolean;
  error: string | null;
  onSubmit: (input: BookInput) => Promise<void>;
};

export function BookFormPage({ book, loading, error, onSubmit }: BookFormPageProps) {
  const [form, setForm] = useState<BookInput>({
    title: book?.title || '',
    author: book?.author || '',
    coverUrl: book?.coverUrl || '',
    isbn: book?.isbn || '',
    status: book?.status || 'Want to Read',
    rating: book?.rating || null,
    startedAt: book?.startedAt || '',
    finishedAt: book?.finishedAt || '',
    notes: book?.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const setField = <K extends keyof BookInput>(field: K, value: BookInput[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setSaving(true);
    try {
      await onSubmit(form);
    } catch (submitFailure) {
      setSubmitError(submitFailure instanceof Error ? submitFailure.message : 'Unable to save this book.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container form-page">
      <a href={book ? `/books/${book.id}` : '/books'} className="back-link">← {book ? 'Back to book' : 'Back to bookshelf'}</a>
      <div className="form-header">
        <span className="eyebrow">{book ? 'Keep the record current' : 'Make room on the shelf'}</span>
        <h1>{book ? 'Edit book' : 'Add a book'}</h1>
        <p>{book ? 'Update the details or leave a new note.' : 'Start with the details you want to remember.'}</p>
      </div>

      {(error || submitError) && <div className="error-notice">{error || submitError}</div>}

      <form className="book-form" onSubmit={handleSubmit}>
        <div className="form-section">
          <span className="form-section-number">01</span>
          <div className="form-section-fields">
            <label>Title <input required value={form.title} onChange={(event) => setField('title', event.target.value)} placeholder="The book's title" /></label>
            <label>Author <input value={form.author || ''} onChange={(event) => setField('author', event.target.value)} placeholder="Who wrote it?" /></label>
            <div className="form-grid-two">
              <label>ISBN <input value={form.isbn || ''} onChange={(event) => setField('isbn', event.target.value)} placeholder="Optional" /></label>
              <label>Cover URL <input type="url" value={form.coverUrl || ''} onChange={(event) => setField('coverUrl', event.target.value)} placeholder="https://…" /></label>
            </div>
          </div>
        </div>
        <div className="form-section">
          <span className="form-section-number">02</span>
          <div className="form-section-fields">
            <label>Status
              <select value={form.status} onChange={(event) => setField('status', event.target.value as BookInput['status'])}>
                {BOOK_STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
            <div className="form-grid-two">
              <label>Started <input type="date" value={form.startedAt || ''} onChange={(event) => setField('startedAt', event.target.value)} /></label>
              <label>Finished <input type="date" value={form.finishedAt || ''} onChange={(event) => setField('finishedAt', event.target.value)} /></label>
            </div>
            <label>Rating
              <select value={form.rating || ''} onChange={(event) => setField('rating', event.target.value ? Number(event.target.value) : null)}>
                <option value="">Not rated</option>
                {[1, 2, 3, 4, 5].map((rating) => <option value={rating} key={rating}>{'★'.repeat(rating)} ({rating}/5)</option>)}
              </select>
            </label>
          </div>
        </div>
        <div className="form-section">
          <span className="form-section-number">03</span>
          <div className="form-section-fields">
            <label>Notes <textarea rows={7} value={form.notes || ''} onChange={(event) => setField('notes', event.target.value)} placeholder="What do you want to remember?" /></label>
          </div>
        </div>
        <div className="form-actions">
          <a className="button button-ghost" href={book ? `/books/${book.id}` : '/books'}>Cancel</a>
          <button className="button button-primary" disabled={saving || loading} type="submit">{saving ? 'Saving…' : book ? 'Save changes' : 'Add to bookshelf'}</button>
        </div>
      </form>
    </div>
  );
}