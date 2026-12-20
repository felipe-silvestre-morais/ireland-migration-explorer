import type { QueryResult } from '../data/types';

export const fmt = new Intl.NumberFormat('en-IE');

export function DataTable({ columns, result }: { columns: string[]; result: QueryResult }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((c) => <th key={c} scope="col">{c}</th>)}
            <th scope="col" className="num">Value</th>
          </tr>
        </thead>
        <tbody>
          {result.series.map((p) => (
            <tr key={p.key.join('|')}>
              {p.key.map((k, i) => <td key={i}>{k}</td>)}
              <td className="num">{p.value === null ? 'n/a' : fmt.format(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
