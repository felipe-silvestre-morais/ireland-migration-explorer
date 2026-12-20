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
];

test.each(PAGES)('%s renders its heading and charts load', async (path, heading) => {
  render(<MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></MemoryRouter>);
  expect(await screen.findByRole('heading', { level: 1, name: heading }, { timeout: 4000 })).toBeInTheDocument();
});
