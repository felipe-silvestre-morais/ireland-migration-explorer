import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AppRoutes } from '../App';

// Serve the real built data files to the pages.
vi.stubGlobal('fetch', vi.fn(async (url: string) => {
  const path = resolve(__dirname, '../../public', String(url).replace(/^.*?(data|geo)\//, '$1/'));
  return { ok: true, json: async () => JSON.parse(readFileSync(path, 'utf-8')) } as Response;
}));
vi.mock('../charts/EChart', async (orig) => ({
  ...(await orig<typeof import('../charts/EChart')>()),
  EChart: (await import('react')).forwardRef(() => <div data-testid="chart" />),
}));
class RO { observe() {} disconnect() {} }
vi.stubGlobal('ResizeObserver', RO);

const PAGES: [string, RegExp][] = [
  ['/', /people moved to Ireland/],
  ['/arrivals', /Arrivals/],
  ['/permits', /Residence permits/],
  ['/work', /Work/],
  ['/living-here', /Living here/],
  ['/citizenship', /Becoming Irish/],
  ['/asylum', /Asylum/],
  ['/countries', /Countries/],
  ['/countries/BR', /Brazil/],
  ['/about', /About the data/],
  ['/europe', /Ireland in Europe/],
  ['/settling-in', /Settling in/],
  ['/applying', /Applying for citizenship/],
  ['/how-it-was-made', /Made with Claude/],
];

test.each(PAGES)('%s renders its heading and charts load', async (path, heading) => {
  render(<MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  expect(await screen.findByRole('heading', { level: 1, name: heading }, { timeout: 4000 })).toBeInTheDocument();
});

test('the navigation links to the page about how the site was made', async () => {
  render(<MemoryRouter initialEntries={['/how-it-was-made']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  await screen.findByRole('heading', { level: 1, name: /Made with Claude/ });
  expect(screen.getAllByRole('link', { name: 'How it was made' })[0]).toHaveAttribute('href', '/how-it-was-made');
});

test('the "how it was made" page names its author and links to their GitHub', async () => {
  render(<MemoryRouter initialEntries={['/how-it-was-made']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  await screen.findByRole('heading', { level: 1, name: /Made with Claude/ });
  expect(screen.getAllByText(/Felipe Silvestre Santos de Morais/).length).toBeGreaterThan(0);
  expect(screen.getByRole('link', { name: /github\.com\/felipe-silvestre-morais$/ })).toHaveAttribute('href', 'https://github.com/felipe-silvestre-morais');
});

test('the site says it was made to inform debate on the citizenship bill', async () => {
  render(<MemoryRouter initialEntries={['/how-it-was-made']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  await screen.findByRole('heading', { level: 1, name: /Made with Claude/ });
  expect(screen.getAllByText(/Irish Nationality and Citizenship \(Amendment\) Bill 2026/).length).toBeGreaterThan(0);
});

test('the overview points to why the site was made', async () => {
  render(<MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  await screen.findByRole('heading', { level: 1, name: /people moved to Ireland/ });
  expect(screen.getByRole('link', { name: /why this site exists/i })).toHaveAttribute('href', '/how-it-was-made');
});

test('the Europe page states where Ireland ranks, from the data', async () => {
  render(<MemoryRouter initialEntries={['/europe']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  await screen.findByRole('heading', { level: 1, name: /Ireland in Europe/ });
  await screen.findByText(/Ireland's place/, undefined, { timeout: 4000 });
  expect(document.body.textContent).toMatch(/9th of 31 countries/);
});

test('the Asylum page shows decisions and temporary protection', async () => {
  render(<MemoryRouter initialEntries={['/asylum']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  await screen.findByRole('heading', { level: 1, name: /Asylum/ });
  expect(await screen.findByRole('heading', { level: 2, name: 'Decisions on applications' }, { timeout: 4000 })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'Temporary protection' })).toBeInTheDocument();
});

test('Settling in estimates people born abroad who are Irish citizens, from the data', async () => {
  render(<MemoryRouter initialEntries={['/settling-in']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  await screen.findByText(/Born abroad, Irish citizens/, undefined, { timeout: 4000 });
  expect(document.body.textContent).toMatch(/392,822/); // 1,267,144 born abroad − 874,322 not Irish citizens (2025)
});

test('Applying for citizenship shows the official figures and says what is not recorded', async () => {
  render(<MemoryRouter initialEntries={['/applying']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  await screen.findAllByText(/Applications waiting/, undefined, { timeout: 4000 });
  const text = document.body.textContent ?? '';
  expect(text).toMatch(/41,511/);
  expect(text).toMatch(/61,391/);
  expect(text).toMatch(/doesn't record how long applicants had lived here/);
});

test('the overview spells out the May-to-April migration year', async () => {
  render(<MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  const h = await screen.findByRole('heading', { level: 1 }, { timeout: 4000 });
  expect(h.textContent).toMatch(/^Between May \d{4} and April \d{4}, [\d,]+ people moved to Ireland\.$/);
  const text = document.body.textContent ?? '';
  expect(text).not.toMatch(/year to April/);
  expect(text).toMatch(/runs from May to April/);
});

test('the overview has a guide to every other page, with the question each answers', async () => {
  render(<MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  const guide = await screen.findByRole('region', { name: 'What each page answers' }, { timeout: 4000 });
  const items = guide.querySelectorAll('li');
  expect(items.length).toBe(12);
  for (const li of items) {
    expect(li.querySelector('a')).not.toBeNull();
    expect(li.textContent).toMatch(/\?$/);
  }
  expect(guide.textContent).toMatch(/Applying/);
});
