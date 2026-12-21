import { AUTHOR, AUTHOR_URL } from '../pages/Made';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { loadCountries } from '../data/load';
import { pickFilters, useFilters } from '../state/filters';
import { fromSearch, toSearch } from '../state/url';
import { FilterBar } from './FilterBar';

export const NAV = [
  { to: '/', label: 'Overview' },
  { to: '/arrivals', label: 'Arrivals' },
  { to: '/permits', label: 'Permits' },
  { to: '/work', label: 'Work' },
  { to: '/living-here', label: 'Living here' },
  { to: '/citizenship', label: 'Citizenship' },
  { to: '/applying', label: 'Applying' },
  { to: '/asylum', label: 'Asylum' },
  { to: '/settling-in', label: 'Settling in' },
  { to: '/europe', label: 'Ireland in Europe' },
  { to: '/countries', label: 'Countries' },
  { to: '/about', label: 'About the data' },
  { to: '/how-it-was-made', label: 'How it was made' },
];

type Theme = 'light' | 'dark';

function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('theme') : null;
    if (saved === 'light' || saved === 'dark') return saved;
    return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.dispatchEvent(new Event('themechange'));
  }, [theme]);
  return [theme, () => setTheme((t) => {
    const n = t === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', n);
    return n;
  })];
}

/** Keep the filters and the address bar in step, so any view can be shared as a link. */
export function UrlSync() {
  const location = useLocation();
  const navigate = useNavigate();
  const filters = useFilters(useShallow(pickFilters));
  const set = useFilters((s) => s.set);
  const [known, setKnown] = useState<Set<string> | null>(null);
  // The last query string this component wrote; anything else came from outside (a link, Back/Forward).
  const written = useRef<string | null>(null);

  useEffect(() => {
    loadCountries().then((c) => setKnown(new Set(c.map((x) => x.iso)))).catch(() => setKnown(new Set()));
  }, []);

  useEffect(() => {
    if (!known || location.search === written.current) return;
    written.current = location.search;
    set(fromSearch(location.search, known.size ? known : undefined));
  }, [known, location.search, set]);

  const search = toSearch(filters);
  useEffect(() => {
    if (!known || written.current === null || search === written.current) return;
    written.current = search;
    navigate({ pathname: location.pathname, search }, { replace: true });
  }, [known, search, location.pathname, navigate]);
  return null;
}

function Mark() {
  // Three converging arcs: routes arriving at one point.
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
      <path d="M2 22 C 8 22, 14 18, 20 8" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M2 14 C 9 14, 14 12, 20 8" fill="none" stroke="var(--s2)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M8 3 C 12 5, 16 6, 20 8" fill="none" stroke="var(--s3)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="21" cy="7.5" r="3" fill="var(--ink)" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [theme, toggleTheme] = useTheme();
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); }, [location.pathname]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <UrlSync />
      <header className="masthead">
        <div className="masthead__inner">
          <NavLink to={{ pathname: '/', search: location.search }} className="wordmark"><Mark />Ireland Migration Explorer</NavLink>
          <button type="button" className="menu-btn" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>Menu</button>
          <nav className="nav" aria-label="Sections" data-open={menu}>
            {NAV.map((n) => (
              <NavLink key={n.to} to={{ pathname: n.to, search: location.search }} end={n.to === '/'}>{n.label}</NavLink>
            ))}
          </nav>
          <button type="button" className="theme-toggle" onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </header>
      <FilterBar />
      <main id="main">{children}</main>
      <footer className="sitefoot">
        <div>
          Built from official statistics published by the CSO, Eurostat and the Department of Enterprise, Tourism and Employment.
          Figures are as published; see <NavLink to={{ pathname: '/about', search: location.search }}>About the data</NavLink> for definitions and caveats.
          {' '}Made by <a href={AUTHOR_URL}>{AUTHOR}</a> with Claude: <NavLink to={{ pathname: '/how-it-was-made', search: location.search }}>how it was made</NavLink>.
        </div>
      </footer>
    </>
  );
}
