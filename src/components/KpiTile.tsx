import { fmt } from './DataTable';

export function KpiTile({ label, value, previous, year, spark, comparedTo = 'the year before' }:
  { label: string; value: number | null | undefined; previous?: number | null; year?: string; spark?: (number | null)[]; comparedTo?: string }) {
  const delta = value != null && previous ? (value - previous) / previous : null;
  const pts = (spark ?? []).filter((v): v is number => v != null);
  const max = Math.max(...pts, 1);
  const min = Math.min(...pts, 0);
  const path = pts.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i / Math.max(pts.length - 1, 1)) * 100},${30 - ((v - min) / (max - min || 1)) * 28}`).join(' ');
  return (
    <div className="kpi">
      <p className="kpi__label">{label}{year ? `, ${year}` : ''}</p>
      <p className="kpi__value">{value == null ? '–' : fmt.format(value)}</p>
      <p className="kpi__delta">
        {delta == null ? '\u00a0' : `${delta >= 0 ? 'Up' : 'Down'} ${Math.abs(delta * 100).toFixed(0)}% on ${comparedTo}`}
      </p>
      {pts.length > 1 && (
        <svg className="kpi__spark" viewBox="0 0 100 32" preserveAspectRatio="none" width="100%" aria-hidden>
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </div>
  );
}
