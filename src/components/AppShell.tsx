import { AUTHOR, AUTHOR_URL } from '../pages/Made';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { loadCountries } from '../data/load';
import { pickFilters, useFilters } from '../state/filters';
import { fromSearch, toSearch } from '../state/url';
import { FilterBar } from './FilterBar';

export const NAV: { to: string; label: string; question?: string }[] = [
  { to: '/', label: 'Overview' },
  { to: '/citizenship', label: 'Citizenship' , question: 'How many people become Irish each year, and what citizenship did they hold before?' },
  { to: '/applying', label: 'Applying' , question: 'How many people apply for citizenship, how many are refused, and how long do they wait?' },
  { to: '/arrivals', label: 'Arrivals' , question: 'Who moves to Ireland and who leaves, by citizenship, age and education?' },
  { to: '/permits', label: 'Permits' , question: 'How many residence permits are issued each year, to whom, and for what reason?' },
  { to: '/work', label: 'Work' , question: 'Which employment permits are issued, in which sectors and counties, and what jobs do non-Irish workers do?' },
  { to: '/living-here', label: 'Living here' , question: 'Where do non-Irish residents live, according to the Census?' },
  { to: '/asylum', label: 'Asylum' , question: 'How many people seek asylum, where do they come from, and how are their applications decided?' },
  { to: '/settling-in', label: 'Settling in' , question: 'How many people born abroad are now Irish citizens, and how do they fare in work and income?' },
  { to: '/europe', label: 'Ireland in Europe' , question: 'How does Ireland compare with other EU countries on citizenship and migration?' },
  { to: '/countries', label: 'Countries' , question: 'What does the official data say about one nationality?' },
  { to: '/about', label: 'About the data' , question: 'Where do the numbers come from, and what do they mean?' },
  { to: '/how-it-was-made', label: 'How it was made' , question: 'Who made this site, how, and why?' },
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

type More = 'none' | 'start' | 'end' | 'both';

/** Which edges of a sideways-scrolling bar have more items hidden past them. */
export function moreSides(left: number, visible: number, total: number): More {
  const before = left > 4;
  const after = left + visible < total - 4;
  return before && after ? 'both' : before ? 'start' : after ? 'end' : 'none';
}

/** On phones the section links form one row you can swipe; the faded edge shows there is more. */
function SectionNav({ search, pathname }: { search: string; pathname: string }) {
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState<More>('none');
  const update = () => {
    const el = ref.current;
    if (el) setMore(moreSides(el.scrollLeft, el.clientWidth, el.scrollWidth));
  };
  useEffect(() => {
    const el = ref.current;
    const a = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && a) {
      // Bring the current page into view only if it is cut off, so the bar starts at the left on the first pages.
      const box = el.getBoundingClientRect(), link = a.getBoundingClientRect();
      if (link.left < box.left || link.right > box.right) {
        el.scrollLeft += link.left - box.left - (box.width - link.width) / 2;
      }
    }
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [pathname]);
  return (
    <nav className="nav" aria-label="Sections" data-more={more} ref={ref} onScroll={update}>
      {NAV.map((n) => (
        <NavLink key={n.to} to={{ pathname: n.to, search }} end={n.to === '/'}>{n.label}</NavLink>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [theme, toggleTheme] = useTheme();
  const location = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <UrlSync />
      <header className="masthead">
        <div className="masthead__inner">
          <NavLink to={{ pathname: '/', search: location.search }} className="wordmark"><Mark />Ireland Migration Explorer</NavLink>
          <SectionNav search={location.search} pathname={location.pathname} />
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
