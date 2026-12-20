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
