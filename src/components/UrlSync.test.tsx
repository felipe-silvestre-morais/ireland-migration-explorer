import { act, render } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { vi } from 'vitest';
import { useFilters } from '../state/filters';
import { DEFAULT_FILTERS } from '../data/query';
import { UrlSync } from './AppShell';

vi.mock('../data/load', () => ({ loadCountries: async () => [{ iso: 'BR' }, { iso: 'PL' }] }));

let go: (to: string) => void = () => {};
function Nav() { go = useNavigate(); return null; }

test('filters follow the address when it changes in the same tab', async () => {
  useFilters.setState(DEFAULT_FILTERS);
  render(<MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><UrlSync /><Nav /></MemoryRouter>);
  await act(async () => { await Promise.resolve(); });
  await act(async () => { go('/citizenship?nat=BR&sex=F'); });
  expect(useFilters.getState().nats).toEqual(['BR']);
  expect(useFilters.getState().sex).toBe('F');
});
