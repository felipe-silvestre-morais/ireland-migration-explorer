import { Fragment, useEffect, useState } from 'react';
import { loadManifest } from '../data/load';
import type { DatasetMeta } from '../data/types';
import { PageHead, PageState } from './common';

export default function About() {
  const [metas, setMetas] = useState<DatasetMeta[] | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => { loadManifest().then(setMetas).catch((e: Error) => setError(e.message)); }, []);

  return (
    <div className="prose">
      <PageHead title="About the data">
        Every number on this site comes from an official publication. Different sources count different things, so they're shown side by side, never added together.
      </PageHead>

      <h2>Reading the charts</h2>
      <ul>
        <li><strong>Arrivals</strong> are the CSO's estimates of people moving to Ireland in each 12-month period from 1 May to 30 April, so the CSO's 2026 figure covers May 2025 to April 2026. Most other figures on this site use calendar years (January to December). The CSO publishes them by broad citizenship group only.</li>
        <li><strong>PPS numbers</strong> are issued to anyone who works or uses public services. They track new arrivals by country, but not everyone who gets one stays.</li>
        <li><strong>Residence permits</strong> cover people from outside the EU/EEA. EU citizens don't need one, so they don't appear.</li>
        <li><strong>Employment permits</strong> are issued per job, not per person. One person can get a new permit and a renewal.</li>
        <li><strong>Citizenship</strong> counts every grant of Irish citizenship, mostly naturalisation. Some years have no breakdown by age or sex.</li>
        <li><strong>Census</strong> figures are snapshots of who lived here on Census night in 2011, 2016 and 2022.</li>
      </ul>

      <h2>Filters</h2>
      <p>
        Filters apply to every chart that can use them. When a chart can't, it says so in a yellow note above it, instead of quietly ignoring the filter.
        If a source only lists a group of countries, choosing a country shows its group and says which one. Links keep your filters, so you can share exactly what you see.
      </p>

      <h2>Sources</h2>
      {!metas ? <PageState error={error} /> : (
        <div className="sources">
          {metas.map((m) => (
            <article key={m.id}>
              <h3>{m.title}</h3>
              <p style={{ margin: 0 }}>{m.counts}.</p>
              <dl>
                <dt>Source</dt><dd><a href={m.source.url} target="_blank" rel="noreferrer">{m.source.name}</a></dd>
                <dt>Years</dt><dd>{m.coverage[0] === m.coverage[1] ? m.coverage[0] : `${m.coverage[0]}–${m.coverage[1]}`}</dd>
                <dt>Licence</dt><dd>{m.source.licence}</dd>
                <dt>Downloaded</dt><dd>{m.source.downloaded}</dd>
                {m.notes?.map((n, i) => <Fragment key={n}><dt>{i === 0 ? 'Notes' : ''}</dt><dd>{n}</dd></Fragment>)}
              </dl>
            </article>
          ))}
        </div>
      )}
      <h2>Maps</h2>
      <p>County boundaries: Tailte Éireann (OSi) National Statutory Boundaries 2019, generalised, CC BY 4.0. World boundaries: Natural Earth, public domain.</p>
    </div>
  );
}
