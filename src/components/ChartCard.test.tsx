import { fireEvent, render, screen } from '@testing-library/react';
import { ChartCard } from './ChartCard';
import type { QueryResult } from '../data/types';

const source = { name: 'Eurostat migr_asyappctza', url: 'https://ec.europa.eu', licence: 'l', downloaded: '2026-12-20' };
const ok: QueryResult = { status: 'ok', series: [{ key: ['2019'], value: 5 }, { key: ['2020'], value: null }], applied: [], ignored: [] };

test('shows an empty state naming the dataset and nationality', () => {
  const r: QueryResult = { ...ok, status: 'empty', series: [], emptyReason: 'No data for Brazil in Asylum applicants.' };
  render(<ChartCard title="Asylum" counts="c" source={source} result={r}><div>chart</div></ChartCard>);
  expect(screen.getByText('No data for Brazil in Asylum applicants.')).toBeInTheDocument();
  expect(screen.queryByText('chart')).not.toBeInTheDocument();
});

test('says when a filter cannot be applied to this chart', () => {
  const r: QueryResult = { ...ok, ignored: [{ dim: 'sex', reason: 'This source has no breakdown by sex' }] };
  render(<ChartCard title="T" counts="c" source={source} result={r}><div>chart</div></ChartCard>);
  expect(screen.getByText(/Sex filter not applied: This source has no breakdown by sex/)).toBeInTheDocument();
});

test('table view shows n/a for missing values', () => {
  render(<ChartCard title="T" counts="c" source={source} result={ok} columns={['Year']}><div>chart</div></ChartCard>);
  fireEvent.click(screen.getByRole('button', { name: /show table/i }));
  expect(screen.getByRole('table')).toBeInTheDocument();
  expect(screen.getByText('n/a')).toBeInTheDocument();
});

test('shows what it counts and links the source', () => {
  render(<ChartCard title="T" counts="People granted citizenship" source={source} result={ok}><div>chart</div></ChartCard>);
  expect(screen.getByText('People granted citizenship')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Eurostat migr_asyappctza/ })).toHaveAttribute('href', 'https://ec.europa.eu');
});
