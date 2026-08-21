import { useCallback, useEffect, useState } from 'react';
import type { Book, BookInput } from './models/book';
import { bookRepository } from './repositories/bookRepository';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { BooksPage } from './pages/BooksPage';
import { BookDetailPage } from './pages/BookDetailPage';
import { BookFormPage } from './pages/BookFormPage';

const getPath = () => window.location.pathname.replace(/\/+$/, '') || '/';

export default function App() {
  const [path, setPath] = useState(getPath);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const refreshBooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBooks(await bookRepository.list());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to load books.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBooks();
  }, [refreshBooks]);

  useEffect(() => {
    const onPopState = () => setPath(getPath());
    window.addEventListener('popstate', onPopState);
    const onClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement).closest('a');
      if (!target || target.target === '_blank' || target.origin !== window.location.origin || target.hasAttribute('download')) return;
      event.preventDefault();
      window.history.pushState({}, '', target.href);
      setPath(getPath());
    };
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('click', onClick);
    };
  }, []);

  const loadBook = useCallback(async (id: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      setSelectedBook(await bookRepository.getById(id));
    } catch (failure) {
      setSelectedBook(null);
      setError(failure instanceof Error ? failure.message : 'Unable to open this book.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    const bookId = path.match(/^\/books\/([^/]+)(?:\/edit)?$/)?.[1];
    if (bookId) void loadBook(bookId);
    else setSelectedBook(null);
  }, [path, loadBook]);

  const saveBook = async (input: BookInput) => {
    const saved = selectedBook
      ? await bookRepository.update(selectedBook.id, input)
      : await bookRepository.create(input);
    setBooks((current) => selectedBook
      ? current.map((book) => book.id === saved.id ? saved : book)
      : [saved, ...current]);
    window.history.pushState({}, '', `/books/${saved.id}`);
    setPath(`/books/${saved.id}`);
  };

  const isDetail = /^\/books\/[^/]+$/.test(path);
  const isEdit = /^\/books\/[^/]+\/edit$/.test(path);
  const isNew = path === '/books/new';

  let page;
  if (path === '/') page = <HomePage books={books} error={error} />;
  else if (path === '/books') page = <BooksPage books={books} error={error} />;
  else if (isNew) page = <BookFormPage book={null} loading={loading} error={error} onSubmit={saveBook} />;
  else if (isEdit) page = <BookFormPage book={selectedBook} loading={detailLoading} error={error} onSubmit={saveBook} />;
  else if (isDetail) page = <BookDetailPage book={selectedBook} loading={detailLoading} error={error} />;
  else page = <div className="page-container not-found-state"><h1>That page is not here.</h1><a className="button button-secondary" href="/">Go home</a></div>;

  return <Layout path={path}>{page}</Layout>;
}