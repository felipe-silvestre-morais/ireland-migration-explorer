import { categoryHeight,  timeSeriesOption, rankOption, pyramidOption, mapOption, shareOption } from './options';
import type { QueryResult } from '../data/types';

const theme = { ink: '#000', ink2: '#333', ink3: '#666', line: '#ddd', surface: '#fff', series: ['#a', '#b', '#c'], seq: ['#0', '#1', '#2', '#3', '#4'], accent: '#a' };
const r = (series: QueryResult['series']): QueryResult => ({ status: 'ok', series, applied: [], ignored: [] });

test('time series keeps gaps as null and fills missing years with null', () => {
  const o = timeSeriesOption(r([{ key: ['2010'], value: 5 }, { key: ['2012'], value: null }, { key: ['2013'], value: 7 }]), theme, { years: [2010, 2013] });
  expect(o.xAxis.data).toEqual(['2010', '2011', '2012', '2013']);
  expect(o.series[0].data).toEqual([5, null, null, 7]);
  expect(o.series[0].connectNulls).toBe(false);
});

test('event markers only appear inside the shown years', () => {
  const o = timeSeriesOption(r([{ key: ['2015'], value: 1 }, { key: ['2021'], value: 2 }]), theme, { years: [2015, 2021], events: true });
  const years = o.series[0].markLine.data.map((d: { xAxis: string }) => d.xAxis);
  expect(years).toEqual(['2016', '2020']);
});

test('two-part keys become one series per group', () => {
  const o = timeSeriesOption(r([{ key: ['2010', 'UK'], value: 1 }, { key: ['2010', 'EU14'], value: 2 }, { key: ['2011', 'UK'], value: 3 }]), theme, { years: [2010, 2011] });
  expect(o.series.map((s: { name: string }) => s.name).sort()).toEqual(['EU14', 'UK']);
  expect(o.series.find((s: { name: string }) => s.name === 'EU14').data).toEqual([2, null]);
});

test('ranking sorts largest first, keeps top N and labels with names', () => {
  const o = rankOption(r([{ key: ['BR'], value: 5 }, { key: ['IN'], value: 9 }, { key: ['PL'], value: 1 }]), theme, { top: 2, labelOf: (k) => ({ BR: 'Brazil', IN: 'India' } as Record<string, string>)[k] ?? k });
  // horizontal bars draw bottom-up, so the largest is last
  expect(o.yAxis.data).toEqual(['Brazil', 'India']);
  expect(o.series[0].data.map((d: { value: number }) => d.value)).toEqual([5, 9]);
});

test('pyramid puts men on the left as negative values', () => {
  const o = pyramidOption(r([{ key: ['25-29', 'M'], value: 4 }, { key: ['25-29', 'F'], value: 6 }, { key: ['0-4', 'F'], value: 1 }]), theme);
  expect(o.yAxis.data).toEqual(['0-4', '25-29']);
  expect(o.series.find((s: { name: string }) => s.name === 'Male').data).toEqual([-0, -4]);
});

test('map data is keyed by the geometry property and labelled with names', () => {
  const o = mapOption(r([{ key: ['BR'], value: 3 }]), theme, { map: 'world', nameProperty: 'iso2', labelOf: () => 'Brazil' });
  expect(o.series[0].nameProperty).toBe('iso2');
  expect(o.series[0].data[0]).toMatchObject({ name: 'BR', key: 'BR', label: 'Brazil', value: 3 });
});

test('maps use quantile colour bands so one large region does not flatten the rest', () => {
  const vals = [1, 2, 3, 4, 5, 6, 7, 8, 9, 1000].map((v, i) => ({ key: [`C${i}`], value: v }));
  const o = mapOption(r(vals), theme, { map: 'x', nameProperty: 'name', labelOf: (k) => k });
  const pieces = o.visualMap.pieces;
  expect(pieces.length).toBe(5);
  expect(pieces[0].min).toBe(0);
  expect(pieces[4].max).toBe(1000);
  expect(pieces[3].max).toBeLessThan(1000);
});

test('census-style series can show only the years that have data', () => {
  const o = timeSeriesOption(r([{ key: ['2011'], value: 1 }, { key: ['2016'], value: 2 }, { key: ['2022'], value: 3 }]), theme, { years: [2005, 2026], onlyDataYears: true });
  expect(o.xAxis.data).toEqual(['2011', '2016', '2022']);
  expect(o.series[0].data).toEqual([1, 2, 3]);
});

const longName = 'Science, research, engineering and technology professionals';

test('ranking labels are never hidden or cut: every row labelled, long names wrap', () => {
  const vals = Array.from({ length: 26 }, (_, i) => ({ key: [i === 0 ? longName : `Country ${i}`], value: 100 - i }));
  const o = rankOption(r(vals), theme, { top: 26 });
  expect(o.yAxis.axisLabel.interval).toBe(0);
  expect(o.yAxis.axisLabel.overflow).toBe('break');
  expect(o.yAxis.data).toContain(longName);
});

test('share chart labels wrap instead of truncating', () => {
  const o = shareOption(r([{ key: [longName, 'A'], value: 1 }, { key: ['B', 'A'], value: 2 }]), theme, {});
  expect(o.yAxis.axisLabel.interval).toBe(0);
  expect(o.yAxis.axisLabel.overflow).toBe('break');
});

test('category charts grow tall enough for their rows and wrapped names', () => {
  const short = Array.from({ length: 26 }, (_, i) => `C${i}`);
  expect(categoryHeight(short)).toBeGreaterThanOrEqual(26 * 20);
  expect(categoryHeight([longName, ...short])).toBeGreaterThan(categoryHeight(['X', ...short]));
  expect(categoryHeight(['A', 'B'])).toBeLessThan(320);
});

test('rankings can keep a natural order (e.g. waiting-time bands) instead of sorting by size', () => {
  const o = rankOption(r([{ key: ['Under 1 year'], value: 9 }, { key: ['Over 4 years'], value: 3 }, { key: ['3–4 years'], value: 1 }]), theme,
    { order: ['Under 1 year', '3–4 years', 'Over 4 years'] });
  expect(o.yAxis.data).toEqual(['Over 4 years', '3–4 years', 'Under 1 year']); // drawn bottom-up, so first in order is on top
});
