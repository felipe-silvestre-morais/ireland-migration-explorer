export type Dim = 'year' | 'nat' | 'sex' | 'age' | 'reason' | 'sector' | 'county' | 'edu' | 'occ' | 'flow' | 'geo' | 'decision' | 'cit' | 'measure';
export type Cell = string | number | null;

export interface Source {
  name: string;
  url: string;
  licence: string;
  downloaded: string;
}

export interface DatasetMeta {
  id: string;
  title: string;
  counts: string;
  source: Source;
  coverage: [number, number];
  dims: Dim[];
  natLevel: 'country' | 'group' | 'mixed' | 'none';
  groupMap?: Record<string, string | null>;
  notes?: string[];
}

export interface Dataset extends DatasetMeta {
  rows: Cell[][];
}

export interface Country {
  iso: string;
  iso3: string | null;
  name: string;
  group: string;
}

/** Filters that pages share. Empty arrays mean "no filter". */
export interface Filters {
  years: [number, number];
  nats: string[];
  sex: 'T' | 'F' | 'M';
  age: [number, number] | null;
  reason: string[];
  sector: string[];
  county: string[];
  edu: string[];
  occ: string[];
}

export interface Point {
  key: string[];
  value: number | null;
}

export interface QueryResult {
  status: 'ok' | 'empty';
  series: Point[];
  applied: Dim[];
  ignored: { dim: Dim; reason: string }[];
  coverageNote?: string;
  natFallback?: string[];
  ageNote?: string;
  /** Human description of why the result is empty. */
  emptyReason?: string;
}
