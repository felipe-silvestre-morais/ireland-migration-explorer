import type { ReactNode } from 'react';
import type { Dataset } from '../data/types';
import type { PageData } from '../state/page';

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}

export function PageState({ error }: { error?: string }) {
  if (error) return <p className="error" role="alert">The data could not be loaded ({error}). Reload the page to try again.</p>;
  return <p className="loading" aria-live="polite">Loading the data…</p>;
}

/** Labels for the CSO's broad citizenship groups. */
import { GROUP_LABEL } from '../data/groups';
export { GROUP_LABEL };
export const groupLabel = (k: string) => GROUP_LABEL[k] ?? k;
export const GROUP_ORDER = ['IE', 'UK', 'EU14', 'EU accession', 'Rest of world'];

/** Nationality label: country name for ISO codes, the CSO's own label otherwise. */
export function natLabeller(data: PageData) {
  return (k: string) => groupLabel(data.ctx.nameOf(k));
}

/** Sum of a dataset's last year, optionally restricted by a predicate on rows. */
export function latest(ds: Dataset, keep: (r: (string | number | null)[]) => boolean = () => true): { year: number; value: number; prev: number; spark: number[]; by: Map<number, number> } {
  const by = new Map<number, number>();
  for (const r of ds.rows) {
    if (!keep(r)) continue;
    const y = r[0] as number;
    by.set(y, (by.get(y) ?? 0) + ((r[r.length - 1] as number) ?? 0));
  }
  const years = [...by.keys()].sort((a, b) => a - b);
  const year = years[years.length - 1];
  return { year, value: by.get(year) ?? 0, prev: by.get(years[years.length - 2]) ?? 0, spark: years.map((y) => by.get(y)!), by };
}

/** Immigrants minus emigrants for each year both are published. */
export function netByYear(imm: Map<number, number>, emi: Map<number, number>): [number, number][] {
  return [...imm.keys()].filter((y) => emi.has(y)).sort((a, b) => a - b).map((y) => [y, imm.get(y)! - emi.get(y)!]);
}

/** The CSO counts migration from 1 May to 30 April; its "2026" is May 2025 to April 2026. */
export function migrationYear(year: number): string {
  return `May ${year - 1} to April ${year}`;
}

export const MIGRATION_YEAR_NOTE = 'Each year runs from May to April: 2026 means May 2025 to April 2026.';
