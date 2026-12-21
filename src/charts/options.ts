/* Pure builders that turn a QueryResult into an ECharts option. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { QueryResult } from '../data/types';

export interface ChartTheme {
  ink: string;
  ink2: string;
  ink3: string;
  line: string;
  surface: string;
  accent: string;
  series: string[];
  seq: string[];
}

export const EVENTS = [
  { year: 2004, label: 'EU enlargement' },
  { year: 2008, label: 'Financial crash' },
  { year: 2016, label: 'Brexit vote' },
  { year: 2020, label: 'COVID-19' },
  { year: 2022, label: 'War in Ukraine' },
];

const nf = new Intl.NumberFormat('en-IE');
const compact = new Intl.NumberFormat('en-IE', { notation: 'compact', maximumFractionDigits: 1 });
export const fmtNum = (v: unknown) => (typeof v === 'number' ? nf.format(v) : 'n/a');

function base(t: ChartTheme): any {
  return {
    color: t.series,
    textStyle: { fontFamily: 'Inter Variable, system-ui, sans-serif', color: t.ink2 },
    animationDuration: 500,
    grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
    tooltip: {
      backgroundColor: t.surface,
      borderColor: t.line,
      textStyle: { color: t.ink, fontSize: 12 },
      valueFormatter: fmtNum,
      confine: true,
    },
    legend: { top: 0, left: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, textStyle: { color: t.ink2, fontSize: 12 }, type: 'scroll' },
  };
}

const valueAxis = (t: ChartTheme) => ({
  type: 'value',
  axisLabel: { color: t.ink3, formatter: (v: number) => compact.format(v) },
  splitLine: { lineStyle: { color: t.line } },
});

export interface TimeSeriesOpts {
  years: [number, number];
  stacked?: boolean;
  area?: boolean;
  events?: boolean;
  labelOf?: (k: string) => string;
  order?: string[];
  /** Use only the years present in the data (for Census snapshots). */
  onlyDataYears?: boolean;
}

/** Keys: [year] or [year, group]. */
export function timeSeriesOption(r: QueryResult, t: ChartTheme, o: TimeSeriesOpts): any {
  const yearsInData = r.series.map((p) => Number(p.key[0]));
  const lo = Math.max(o.years[0], Math.min(...yearsInData));
  const hi = Math.min(o.years[1], Math.max(...yearsInData));
  const xs: string[] = o.onlyDataYears
    ? [...new Set(yearsInData)].sort((a, b) => a - b).map(String)
    : Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i));
  const groups = new Map<string, Map<string, number | null>>();
  for (const p of r.series) {
    const g = p.key[1] ?? '';
    if (!groups.has(g)) groups.set(g, new Map());
    groups.get(g)!.set(p.key[0], p.value);
  }
  let names = [...groups.keys()];
  if (o.order) names = names.sort((a, b) => (o.order!.indexOf(a) + 1 || 99) - (o.order!.indexOf(b) + 1 || 99));
  else if (names.length > 1) {
    const total = (g: string) => [...groups.get(g)!.values()].reduce<number>((s, v) => s + (v ?? 0), 0);
    names.sort((a, b) => total(b) - total(a));
  }
  const series = names.map((g, i) => ({
    name: o.labelOf ? o.labelOf(g) : g || 'Total',
    type: 'line',
    smooth: 0.2,
    symbol: 'circle',
    symbolSize: 5,
    showSymbol: xs.length < 25,
    connectNulls: false,
    stack: o.stacked ? 'total' : undefined,
    areaStyle: o.area || o.stacked ? { opacity: o.stacked ? 0.85 : 0.12 } : undefined,
    lineStyle: { width: o.stacked ? 1 : 2.2 },
    emphasis: { focus: 'series' },
    data: xs.map((x) => (groups.get(g)!.has(x) ? groups.get(g)!.get(x)! : null)),
    ...(i === 0 && o.events
      ? {
        markLine: {
          symbol: 'none',
          silent: true,
          lineStyle: { color: t.ink3, type: 'dashed', width: 1 },
          label: { color: t.ink3, fontSize: 11, formatter: (p: any) => p.data.name, position: 'insideEndTop' },
          data: EVENTS.filter((e) => e.year > lo && e.year < hi).map((e) => ({ xAxis: String(e.year), name: e.label })),
        },
      }
      : {}),
  }));
  return {
    ...base(t),
    legend: names.length > 1 ? base(t).legend : { show: false },
    tooltip: { ...base(t).tooltip, trigger: 'axis' },
    xAxis: { type: 'category', data: xs, boundaryGap: false, axisLine: { lineStyle: { color: t.line } }, axisLabel: { color: t.ink3 }, axisTick: { show: false } },
    yAxis: valueAxis(t),
    series,
  };
}

/** Keys: [category]. Horizontal bars, largest at the top. */
const LABEL_WIDTH = 190;
const CHARS_PER_LINE = 28; // ~12px Inter in LABEL_WIDTH

/** Every category labelled; long names wrap onto more lines instead of being cut. */
const categoryLabel = (t: ChartTheme) => ({ color: t.ink2, width: LABEL_WIDTH, overflow: 'break', interval: 0, lineHeight: 14, fontSize: 12 });

/** Pixel height that fits these category labels (wrapped) with room for the axis. */
export function categoryHeight(labels: string[]): number {
  const rows = labels.reduce((h, l) => h + Math.max(22, Math.ceil(l.length / CHARS_PER_LINE) * 14 + 8), 0);
  return rows + 56;
}

export function rankOption(r: QueryResult, t: ChartTheme, o: { top?: number; labelOf?: (k: string) => string; selected?: string[]; order?: string[] }): any {
  const pos = (k: string) => { const i = o.order?.indexOf(k) ?? -1; return i < 0 ? Infinity : i; };
  const rows = [...r.series].filter((p) => p.value != null)
    .sort(o.order ? (a, b) => pos(a.key[0]) - pos(b.key[0]) : (a, b) => (b.value ?? 0) - (a.value ?? 0))
    .slice(0, o.top ?? 15).reverse();
  const sel = new Set(o.selected ?? []);
  return {
    ...base(t),
    legend: { show: false },
    grid: { ...base(t).grid, top: 8 },
    tooltip: { ...base(t).tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: valueAxis(t),
    yAxis: { type: 'category', data: rows.map((p) => (o.labelOf ? o.labelOf(p.key[0]) : p.key[0])), axisLabel: categoryLabel(t), axisTick: { show: false }, axisLine: { show: false } },
    series: [{
      type: 'bar',
      barMaxWidth: 18,
      itemStyle: { borderRadius: [0, 3, 3, 0] },
      data: rows.map((p) => ({ value: p.value, key: p.key[0], itemStyle: { color: sel.size && !sel.has(p.key[0]) ? t.ink3 : t.accent } })),
    }],
  };
}

const bandStart = (b: string) => (/^\d+/.test(b) ? Number(/^\d+/.exec(b)![0]) : 999);

/** Keys: [age, sex]. */
export function pyramidOption(r: QueryResult, t: ChartTheme): any {
  const ages = [...new Set(r.series.map((p) => p.key[0]))].filter((a) => /^\d/.test(a)).sort((a, b) => bandStart(a) - bandStart(b));
  const val = (age: string, sex: string) => r.series.find((p) => p.key[0] === age && p.key[1] === sex)?.value ?? 0;
  return {
    ...base(t),
    color: [t.series[2], t.series[1]],
    tooltip: { ...base(t).tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => fmtNum(Math.abs(v)) },
    xAxis: { ...valueAxis(t), axisLabel: { color: t.ink3, formatter: (v: number) => compact.format(Math.abs(v)) } },
    yAxis: { type: 'category', data: ages, axisTick: { show: false }, axisLine: { show: false }, axisLabel: { color: t.ink2 } },
    series: [
      { name: 'Male', type: 'bar', stack: 'p', barCategoryGap: '18%', data: ages.map((a) => -val(a, 'M')) },
      { name: 'Female', type: 'bar', stack: 'p', data: ages.map((a) => val(a, 'F')) },
    ],
  };
}

/** Keys: [category, part]. 100% stacked horizontal bars. */
export function shareOption(r: QueryResult, t: ChartTheme, o: { labelOf?: (k: string) => string; top?: number; parts?: string[] }): any {
  const totals = new Map<string, number>();
  for (const p of r.series) totals.set(p.key[0], (totals.get(p.key[0]) ?? 0) + (p.value ?? 0));
  const cats = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, o.top ?? 12).map(([k]) => k).reverse();
  const parts = o.parts ?? [...new Set(r.series.map((p) => p.key[1]))];
  const get = (c: string, part: string) => r.series.find((p) => p.key[0] === c && p.key[1] === part)?.value ?? 0;
  return {
    ...base(t),
    tooltip: { ...base(t).tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `${v.toFixed(0)}%` },
    xAxis: { type: 'value', max: 100, axisLabel: { color: t.ink3, formatter: '{value}%' }, splitLine: { lineStyle: { color: t.line } } },
    yAxis: { type: 'category', data: cats.map((c) => (o.labelOf ? o.labelOf(c) : c)), axisTick: { show: false }, axisLine: { show: false }, axisLabel: categoryLabel(t) },
    grid: { ...base(t).grid, top: 40 },
    series: parts.map((part) => ({
      name: part, type: 'bar', stack: 's', barMaxWidth: 20,
      data: cats.map((c) => (100 * get(c, part)) / (totals.get(c) || 1)),
    })),
  };
}

/** Five colour bands with roughly equal numbers of regions in each. */
export function quantilePieces(values: number[], colors: string[]) {
  const v = [...values].sort((a, b) => a - b);
  if (!v.length) return [{ min: 0, max: 1, color: colors[0], label: 'No data' }];
  const n = colors.length;
  const cuts = [0];
  for (let i = 1; i < n; i++) cuts.push(v[Math.min(v.length - 1, Math.floor((i * v.length) / n))]);
  cuts.push(v[v.length - 1]);
  return colors.map((color, i) => ({
    min: cuts[i], max: cuts[i + 1], color,
    label: `${compact.format(cuts[i])}–${compact.format(cuts[i + 1])}`,
  }));
}

/** Keys: [region]. Data names match the map geometry's `nameProperty`. */
export function mapOption(r: QueryResult, t: ChartTheme, o: { map: string; nameProperty: string; labelOf: (k: string) => string; roam?: boolean }): any {
  const data = r.series.filter((p) => p.value != null).map((p) => ({ name: p.key[0], value: p.value, key: p.key[0], label: o.labelOf(p.key[0]) }));
  return {
    tooltip: {
      ...base(t).tooltip, trigger: 'item',
      formatter: (p: any) => `${p.data?.label ?? o.labelOf(p.name)}<br/><b>${p.value == null || Number.isNaN(p.value) ? 'No data' : fmtNum(p.value)}</b>`,
    },
    textStyle: base(t).textStyle,
    visualMap: {
      type: 'piecewise', left: 8, bottom: 8, itemWidth: 12, itemHeight: 10, itemGap: 4,
      pieces: quantilePieces(data.map((d) => d.value as number), t.seq),
      textStyle: { color: t.ink3, fontSize: 11 },
    },
    series: [{
      type: 'map', map: o.map, roam: o.roam ?? false, data, nameProperty: o.nameProperty,
      itemStyle: { areaColor: t.line, borderColor: t.surface, borderWidth: 0.6 },
      emphasis: { label: { show: false }, itemStyle: { areaColor: t.series[1] } },
      select: { disabled: true },
    }],
  };
}
