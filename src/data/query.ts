import type { Cell, Dataset, Dim, Filters, Point, QueryResult } from './types';

export const FIRST_YEAR = 2005;
export const LAST_YEAR = 2026;

export const DEFAULT_FILTERS: Filters = {
  years: [FIRST_YEAR, LAST_YEAR],
  nats: [],
  sex: 'T',
  age: null,
  reason: [],
  sector: [],
  county: [],
  edu: [],
  occ: [],
};

export interface QueryContext {
  groupLabel?: (group: string) => string;
  groupOf: (iso: string) => string | undefined;
  nameOf: (iso: string) => string;
}

export interface QueryOptions {
  /** Values a chart pins regardless of the user's filters, e.g. { flow: ['Immigrants'] }. */
  fixed?: Partial<Record<Dim, string[]>>;
  /** User filters this chart deliberately does not apply (e.g. a year scrubber chart). */
  skip?: Dim[];
  /** Values a chart leaves out, e.g. { nat: ['IE'] } for a ranking of other citizenships. */
  exclude?: Partial<Record<Dim, string[]>>;
}

const PAGE_DIMS: Dim[] = ['reason', 'sector', 'county', 'edu', 'occ'];
const DIM_LABEL: Record<Dim, string> = {
  year: 'Year', nat: 'Nationality', sex: 'Sex', age: 'Age', reason: 'Reason', sector: 'Sector',
  county: 'County', edu: 'Education', occ: 'Occupation', flow: 'Direction', geo: 'Country', decision: 'Decision', cit: 'Citizenship group', measure: 'Measure',
};
export const dimLabel = (d: Dim) => DIM_LABEL[d];

/** '25-29' -> [25, 29], '65+' -> [65, 120]; null for 'Unknown' / 'Not broken down'. */
export function parseBand(label: string): [number, number] | null {
  const m = /^(\d+)-(\d+)$/.exec(label);
  if (m) return [Number(m[1]), Number(m[2])];
  const p = /^(\d+)\+$/.exec(label);
  if (p) return [Number(p[1]), 120];
  return null;
}

export function query(ds: Dataset, f: Filters, groupBy: Dim[], ctx: QueryContext, opts: QueryOptions = {}): QueryResult {
  const idx = Object.fromEntries(ds.dims.map((d, i) => [d, i])) as Partial<Record<Dim, number>>;
  const has = (d: Dim) => idx[d] !== undefined;
  const skip = new Set(opts.skip ?? []);
  const applied: Dim[] = [];
  const ignored: QueryResult['ignored'] = [];
  const preds: ((r: Cell[]) => boolean)[] = [];
  const result: QueryResult = { status: 'ok', series: [], applied, ignored };

  // Years: clamp to what the source covers.
  if (!skip.has('year')) {
    const [cLo, cHi] = ds.coverage;
    const lo = Math.max(f.years[0], cLo);
    const hi = Math.min(f.years[1], cHi);
    const isDefault = f.years[0] === DEFAULT_FILTERS.years[0] && f.years[1] === DEFAULT_FILTERS.years[1];
    if (!isDefault && (f.years[0] < cLo || f.years[1] > cHi)) {
      result.coverageNote = cLo === cHi ? `This source covers ${cLo} only.` : `This source covers ${cLo}–${cHi}.`;
    }
    if (lo > hi) {
      return { ...result, status: 'empty', emptyReason: `No data in ${f.years[0]}–${f.years[1]}: ${result.coverageNote}` };
    }
    preds.push((r) => (r[0] as number) >= lo && (r[0] as number) <= hi);
  }

  // Nationality, with group fallback for sources that don't list every country.
  let natNames: string[] = [];
  if (f.nats.length && !skip.has('nat') && !opts.fixed?.nat) {
    natNames = f.nats.map(ctx.nameOf);
    if (!has('nat')) {
      ignored.push({ dim: 'nat', reason: 'This source has no nationality breakdown' });
    } else {
      const i = idx.nat!;
      const present = new Set(ds.rows.map((r) => r[i] as string));
      const keys = new Set<string>();
      const fallback: string[] = [];
      for (const iso of f.nats) {
        if (ds.natLevel === 'country' || (ds.natLevel === 'mixed' && present.has(iso))) {
          keys.add(iso);
          continue;
        }
        const gm = ds.groupMap ?? {};
        if (iso in gm) {
          // Listed under its own code (e.g. GB as "UK"), or explicitly not covered (null).
          if (gm[iso]) keys.add(gm[iso]!);
          continue;
        }
        const g = gm[ctx.groupOf(iso) ?? ''] ?? gm['*'];
        if (g) {
          keys.add(g);
          fallback.push(`${ctx.nameOf(iso)} isn't listed separately in this source; showing "${ctx.groupLabel?.(g) ?? g}", which includes it.`);
        }
      }
      if (fallback.length) result.natFallback = fallback;
      applied.push('nat');
      preds.push((r) => keys.has(r[i] as string));
    }
  }

  // Sex.
  if (f.sex !== 'T' && !skip.has('sex') && !opts.fixed?.sex) {
    if (has('sex')) {
      const i = idx.sex!;
      applied.push('sex');
      preds.push((r) => r[i] === f.sex);
    } else ignored.push({ dim: 'sex', reason: 'This source has no breakdown by sex' });
  }

  // Age range: keep bands that overlap it.
  if (f.age && !skip.has('age')) {
    if (has('age')) {
      const i = idx.age!;
      const [lo, hi] = f.age;
      let approx = false;
      const bands = new Set(ds.rows.map((r) => r[i] as string));
      const keep = new Set<string>();
      for (const b of bands) {
        const p = parseBand(b);
        if (!p || p[1] < lo || p[0] > hi) continue;
        keep.add(b);
        if (p[0] < lo || p[1] > hi) approx = true;
      }
      if (approx) result.ageNote = `This source uses its own age bands (${[...bands].filter((b) => parseBand(b)).join(', ')}); the closest match is shown.`;
      applied.push('age');
      preds.push((r) => keep.has(r[i] as string));
    } else ignored.push({ dim: 'age', reason: 'This source has no breakdown by age' });
  }

  // Page-specific filters.
  for (const d of PAGE_DIMS) {
    const vals = f[d as keyof Filters] as string[];
    if (!vals.length || skip.has(d) || opts.fixed?.[d]) continue;
    if (has(d)) {
      const i = idx[d]!;
      const set = new Set(vals);
      applied.push(d);
      preds.push((r) => set.has(r[i] as string));
    } else ignored.push({ dim: d, reason: `${DIM_LABEL[d]} filter not available in this source` });
  }

  // Values pinned by the chart.
  for (const [d, vals] of Object.entries(opts.fixed ?? {}) as [Dim, string[]][]) {
    if (!has(d)) continue;
    const i = idx[d]!;
    const set = new Set(vals);
    preds.push((r) => set.has(String(r[i])));
  }

  for (const [d, vals] of Object.entries(opts.exclude ?? {}) as [Dim, string[]][]) {
    if (!has(d)) continue;
    const i = idx[d]!;
    const set = new Set(vals);
    preds.push((r) => !set.has(String(r[i])));
  }

  // Aggregate.
  const gi = groupBy.map((d) => idx[d]);
  if (gi.some((i) => i === undefined)) throw new Error(`${ds.id} has no dimension in ${groupBy.join(',')}`);
  const acc = new Map<string, Point>();
  for (const r of ds.rows) {
    if (!preds.every((p) => p(r))) continue;
    const key = gi.map((i) => String(r[i!]));
    const k = key.join('\u0000');
    const v = r[r.length - 1] as number | null;
    const cur = acc.get(k);
    if (!cur) acc.set(k, { key, value: v });
    else if (v !== null) cur.value = (cur.value ?? 0) + v;
  }
  result.series = [...acc.values()].sort((a, b) => cmpKeys(a.key, b.key));
  if (!result.series.length) {
    result.status = 'empty';
    result.emptyReason = natNames.length
      ? `No data for ${natNames.join(', ')} in ${ds.title}.`
      : `No data in ${ds.title} for these filters.`;
  }
  return result;
}

function cmpKeys(a: string[], b: string[]): number {
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i];
    const nx = Number(x), ny = Number(y);
    const c = !Number.isNaN(nx) && !Number.isNaN(ny) ? nx - ny : x.localeCompare(y);
    if (c) return c;
  }
  return 0;
}
