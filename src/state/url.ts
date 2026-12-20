import { DEFAULT_FILTERS, FIRST_YEAR, LAST_YEAR } from '../data/query';
import type { Filters } from '../data/types';

const LIST_KEYS = ['reason', 'sector', 'county', 'edu', 'occ'] as const;

export function toSearch(f: Filters): string {
  const p = new URLSearchParams();
  if (f.years[0] !== DEFAULT_FILTERS.years[0] || f.years[1] !== DEFAULT_FILTERS.years[1]) p.set('y', `${f.years[0]}-${f.years[1]}`);
  if (f.nats.length) p.set('nat', f.nats.join(','));
  if (f.sex !== 'T') p.set('sex', f.sex);
  if (f.age) p.set('age', `${f.age[0]}-${f.age[1]}`);
  for (const k of LIST_KEYS) if (f[k].length) p.set(k, f[k].join('|'));
  const s = p.toString();
  return s ? `?${s}` : '';
}

function range(v: string | null, lo: number, hi: number): [number, number] | null {
  const m = v ? /^(\d{1,4})-(\d{1,4})$/.exec(v) : null;
  if (!m) return null;
  let a = Number(m[1]), b = Number(m[2]);
  if (a > b) [a, b] = [b, a];
  if (b < lo || a > hi) return null; // entirely outside: drop
  return [Math.max(lo, a), Math.min(hi, b)];
}

/** Page filters whose values aren't options on this page, with those values removed; null if all are fine. */
export function pruneToOptions(f: Filters, pageFilters: { dim: (typeof LIST_KEYS)[number]; options: string[]; label?: string }[]): Partial<Filters> | null {
  const out: Partial<Filters> = {};
  for (const pf of pageFilters) {
    const ok = new Set(pf.options);
    const kept = f[pf.dim].filter((v) => ok.has(v));
    if (kept.length !== f[pf.dim].length) out[pf.dim] = kept;
  }
  return Object.keys(out).length ? out : null;
}

/** Parse a shared link. Anything invalid is dropped; valid parts are kept. */
export function fromSearch(search: string, knownIsos?: Set<string>): Filters {
  const p = new URLSearchParams(search);
  const sex = p.get('sex');
  const nats = (p.get('nat') ?? '').split(',').map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z]{2}$/.test(s) && (!knownIsos || knownIsos.has(s)));
  const f: Filters = {
    ...DEFAULT_FILTERS,
    years: range(p.get('y'), FIRST_YEAR, LAST_YEAR) ?? DEFAULT_FILTERS.years,
    nats: [...new Set(nats)],
    sex: sex === 'F' || sex === 'M' ? sex : 'T',
    age: range(p.get('age'), 0, 120),
  };
  for (const k of LIST_KEYS) {
    const v = p.get(k);
    f[k] = v ? v.split('|').filter(Boolean) : [];
  }
  return f;
}
