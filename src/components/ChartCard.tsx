import { useState, type ReactNode } from 'react';
import { dimLabel } from '../data/query';
import type { QueryResult, Source } from '../data/types';
import { DataTable } from './DataTable';

export interface ChartCardProps {
  title: string;
  /** What one unit in this chart is, in plain words. */
  counts: string;
  source: Source;
  result: QueryResult;
  /** Column names for the table view, one per key part. */
  columns?: string[];
  notes?: string[];
  /** Return a PNG data URL of the chart, if it can make one. */
  onPng?: () => string | undefined;
  size?: 'wide' | '8' | '4';
  children: ReactNode;
}

function download(name: string, href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function toCsv(columns: string[], result: QueryResult): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [[...columns, 'Value'].map(esc).join(',')];
  for (const p of result.series) lines.push([...p.key, p.value === null ? '' : String(p.value)].map(esc).join(','));
  return lines.join('\n');
}

export function ChartCard({ title, counts, source, result, columns, notes, onPng, size, children }: ChartCardProps) {
  const [table, setTable] = useState(false);
  const cols = columns ?? result.series[0]?.key.map((_, i) => `Key ${i + 1}`) ?? [];
  const banners: string[] = [
    ...(result.natFallback ?? []),
    ...result.ignored.map((i) => `${dimLabel(i.dim)} filter not applied: ${i.reason}.`),
    ...(result.coverageNote ? [result.coverageNote] : []),
    ...(result.ageNote ? [result.ageNote] : []),
  ];

  return (
    <section className={`card${size ? ` card--${size}` : ''}`} aria-label={title}>
      <header className="card__head">
        <div>
          <h3 className="card__title">{title}</h3>
          <p className="card__counts">{counts}</p>
        </div>
        {result.status === 'ok' && (
          <div className="card__tools">
            <button type="button" className="tool" aria-pressed={table} onClick={() => setTable((t) => !t)}>
              {table ? 'Show chart' : 'Show table'}
            </button>
            <button type="button" className="tool"
              onClick={() => download(`${slug(title)}.csv`, URL.createObjectURL(new Blob([toCsv(cols, result)], { type: 'text/csv' })))}>
              CSV
            </button>
            {onPng && (
              <button type="button" className="tool" onClick={() => { const u = onPng(); if (u) download(`${slug(title)}.png`, u); }}>
                PNG
              </button>
            )}
          </div>
        )}
      </header>

      {banners.length > 0 && (
        <ul className="card__banners" role="note">
          {banners.map((b) => <li key={b}>{b}</li>)}
        </ul>
      )}

      <div className="card__body">
        {result.status === 'empty' ? (
          <div className="empty">
            <p>{result.emptyReason ?? 'No data for these filters.'}</p>
            <p className="empty__hint">Try another nationality, or widen the year range.</p>
          </div>
        ) : table ? (
          <DataTable columns={cols} result={result} />
        ) : (
          children
        )}
      </div>

      <footer className="card__foot">
        <span>Source: <a href={source.url} target="_blank" rel="noreferrer">{source.name}</a></span>
        {notes && notes.length > 0 && (
          <details className="card__notes">
            <summary>About this data</summary>
            <ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </details>
        )}
      </footer>
    </section>
  );
}
