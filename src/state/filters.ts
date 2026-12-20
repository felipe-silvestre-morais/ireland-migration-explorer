import { create } from 'zustand';
import { DEFAULT_FILTERS } from '../data/query';
import type { Filters } from '../data/types';

interface FilterStore extends Filters {
  set: (p: Partial<Filters>) => void;
  toggleNat: (iso: string) => void;
  toggle: (dim: 'reason' | 'sector' | 'county' | 'edu' | 'occ', value: string) => void;
  reset: () => void;
}

export const useFilters = create<FilterStore>((set) => ({
  ...DEFAULT_FILTERS,
  set: (p) => set(p),
  toggleNat: (iso) => set((s) => ({ nats: s.nats.includes(iso) ? s.nats.filter((n) => n !== iso) : [...s.nats, iso] })),
  toggle: (dim, value) => set((s) => ({ [dim]: s[dim].includes(value) ? s[dim].filter((v) => v !== value) : [...s[dim], value] })),
  reset: () => set(DEFAULT_FILTERS),
}));

export function pickFilters(s: FilterStore): Filters {
  const { years, nats, sex, age, reason, sector, county, edu, occ } = s;
  return { years, nats, sex, age, reason, sector, county, edu, occ };
}
