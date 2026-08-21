import { useEffect, useState, type ReactNode } from 'react';

type LayoutProps = {
  children: ReactNode;
  path: string;
};

const navItems = [
  { label: 'Home', href: '/' },
  { label: 'Books', href: '/books' },
];

export function Layout({ children, path }: LayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [path]);

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="Personal Space home">
          <span className="wordmark-symbol">◒</span>
          <span>personal space</span>
        </a>
        <button
          className="menu-button"
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
        </button>
        <nav className={`site-nav${menuOpen ? ' site-nav-open' : ''}`}>
          {navItems.map((item) => (
            <a className={path === item.href ? 'nav-active' : ''} href={item.href} key={item.href}>
              {item.label}
            </a>
          ))}
          <a className="nav-add" href="/books/new">
            <span>+</span> Add book
          </a>
        </nav>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <span>Notes from a life in progress.</span>
        <span>Personal Space / 2026</span>
      </footer>
    </div>
  );
}