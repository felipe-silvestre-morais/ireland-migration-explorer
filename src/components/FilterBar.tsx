import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { FIRST_YEAR, LAST_YEAR } from '../data/query';
import type { Country, DatasetMeta, Dim } from '../data/types';
import { pickFilters, useFilters } from '../state/filters';
import { useCountries, usePage, type PageFilter } from '../state/page';

const AGE_PRESETS: { label: string; value: [number, number] | null }[] = [
  { label: 'All ages', value: null },
  { label: 'Under 15', value: [0, 14] },
  { label: '15–24', value: [15, 24] },
  { label: '25–34', value: [25, 34] },
  { label: '35–44', value: [35, 44] },
  { label: '45–64', value: [45, 64] },
  { label: '65 and over', value: [65, 120] },
];
const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);

/** Why a global filter does nothing on this page, or null if at least one chart uses it. */
export function dimmedReason(metas: DatasetMeta[], dim: Dim): string | null {
  if (!metas.length) return null;
  if (metas.some((m) => m.dims.includes(dim))) return null;
  const what = { nat: 'nationality', sex: 'sex', age: 'age' }[dim as 'nat' | 'sex' | 'age'] ?? dim;
  return `The data on this page has no breakdown by ${what}.`;
}

function useOutside(ref: React.RefObject<HTMLElement>, close: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, close]);
}

export function NatPicker({ countries, selected, onToggle, label = 'Add a nationality' }:
  { countries: Country[]; selected: string[]; onToggle: (iso: string) => void; label?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();
  useOutside(ref, () => setOpen(false));
  const matches = useMemo(() => {
    const n = q.trim().toLowerCase();
    return countries.filter((c) => !n || c.name.toLowerCase().includes(n) || c.iso.toLowerCase() === n).slice(0, 60);
  }, [q, countries]);
  const pick = (iso: string) => { onToggle(iso); setQ(''); setOpen(false); };

  return (
    <div className="natpicker" ref={ref}>
      <input
        className="control"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={label}
        placeholder={label}
        value={q}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, matches.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && matches[active]) { e.preventDefault(); pick(matches[active].iso); }
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && matches.length > 0 && (
        <ul className="natpicker__list" role="listbox" id={listId}>
          {matches.map((c, i) => (
            <li key={c.iso} role="option" aria-selected={i === active}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(c.iso); }}>
              <span>{selected.includes(c.iso) ? '✓ ' : ''}{c.name}</span>
              <small>{c.group}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MultiSelect({ pf, selected, onToggle }: { pf: PageFilter; selected: string[]; onToggle: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  return (
    <div className="multi" ref={ref}>
      <button type="button" className="control" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {pf.label}{selected.length ? ` (${selected.length})` : ''} ▾
      </button>
      {open && (
        <div className="multi__panel" role="group" aria-label={pf.label}>
          {pf.options.map((o) => (
            <label key={o}>
              <input type="checkbox" checked={selected.includes(o)} onChange={() => onToggle(o)} />
              <span>{o}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function FilterBar() {
  const f = useFilters(useShallow(pickFilters));
  const { set, toggleNat, toggle, reset } = useFilters(useShallow((s) => ({ set: s.set, toggleNat: s.toggleNat, toggle: s.toggle, reset: s.reset })));
  const { metas, pageFilters } = usePage(useShallow((s) => ({ metas: s.metas, pageFilters: s.pageFilters })));
  const countries = useCountries() ?? [];
  const [open, setOpen] = useState(false);
  const name = (iso: string) => countries.find((c) => c.iso === iso)?.name ?? iso;
  const dim = (d: Dim) => dimmedReason(metas, d);
  const agePreset = AGE_PRESETS.findIndex((p) => JSON.stringify(p.value) === JSON.stringify(f.age));

  const chips: { label: string; remove: () => void }[] = [
    ...f.nats.map((n) => ({ label: name(n), remove: () => toggleNat(n) })),
    ...(f.sex !== 'T' ? [{ label: f.sex === 'F' ? 'Female' : 'Male', remove: () => set({ sex: 'T' }) }] : []),
    ...(f.age ? [{ label: agePreset > 0 ? AGE_PRESETS[agePreset].label : `Age ${f.age[0]}–${f.age[1]}`, remove: () => set({ age: null }) }] : []),
    ...(['reason', 'sector', 'county', 'edu', 'occ'] as const).flatMap((d) => f[d].map((v) => ({ label: v, remove: () => toggle(d, v) }))),
  ];
  const active = chips.length > 0 || f.years[0] !== FIRST_YEAR || f.years[1] !== LAST_YEAR;

  return (
    <div className="filterbar" role="region" aria-label="Filters">
      <div className="filterbar__inner" data-open={open}>
        <button type="button" className="control filters-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          Filters{chips.length ? ` (${chips.length})` : ''}
        </button>

        <div className="fgroup">
          <span className="flabel" id="yl">Years</span>
          <select className="control" aria-label="From year" value={f.years[0]}
            onChange={(e) => { const v = Number(e.target.value); set({ years: [v, Math.max(v, f.years[1])] }); }}>
            {YEARS.map((y) => <option key={y}>{y}</option>)}
          </select>
          <span aria-hidden>to</span>
          <select className="control" aria-label="To year" value={f.years[1]}
            onChange={(e) => { const v = Number(e.target.value); set({ years: [Math.min(v, f.years[0]), v] }); }}>
            {YEARS.map((y) => <option key={y}>{y}</option>)}
          </select>
        </div>

        <div className="fgroup" data-dimmed={!!dim('nat')} title={dim('nat') ?? undefined}>
          <span className="flabel">Nationality</span>
          <NatPicker countries={countries} selected={f.nats} onToggle={toggleNat} />
        </div>

        <div className="fgroup" data-dimmed={!!dim('sex')} title={dim('sex') ?? undefined}>
          <span className="flabel" id="sexl">Sex</span>
          <div className="seg" role="group" aria-labelledby="sexl">
            {(['T', 'F', 'M'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={f.sex === s} onClick={() => set({ sex: s })}>
                {{ T: 'All', F: 'Female', M: 'Male' }[s]}
              </button>
            ))}
          </div>
        </div>

        <div className="fgroup" data-dimmed={!!dim('age')} title={dim('age') ?? undefined}>
          <span className="flabel">Age</span>
          <select className="control" aria-label="Age" value={Math.max(agePreset, 0)}
            onChange={(e) => set({ age: AGE_PRESETS[Number(e.target.value)].value })}>
            {AGE_PRESETS.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}
          </select>
        </div>

        {pageFilters.map((pf) => (
          <div className="fgroup" key={pf.dim}>
            <MultiSelect pf={pf} selected={f[pf.dim]} onToggle={(v) => toggle(pf.dim, v)} />
          </div>
        ))}

        {active && <div className="fgroup"><button type="button" className="linkbtn" onClick={reset}>Clear all</button></div>}

        <div className="chips" aria-live="polite">
          {chips.map((c) => (
            <span className="chip" key={c.label}>
              {c.label}
              <button type="button" aria-label={`Remove ${c.label}`} onClick={c.remove}>×</button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
