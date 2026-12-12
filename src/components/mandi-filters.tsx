'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const hydrated = () => true;
const server = () => false;

export function MandiFilters({ search, district, selectedMandi, date, today, districts, mandis, labels }: {
  search: string; district: string; selectedMandi: string; date?: string; today: string; districts: string[];
  mandis: Array<{ id: string; label: string }>;
  labels: { search: string; district: string; market: string; date: string; filter: string };
}) {
  const ready = useSyncExternalStore(subscribe, hydrated, server);
  return <form className="card" action="/mandi" method="get">
    <fieldset disabled={!ready} className="grid gap-3 md:grid-cols-5">
      <label>{labels.search}<input className="field" name="q" defaultValue={search} /></label>
      <label>{labels.market}<select className="field" name="mandi" defaultValue={selectedMandi}>
        <option value="">{labels.market}</option>
        {mandis.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <label>{labels.district}<select className="field" name="district" defaultValue={district}>
        <option value="">{labels.district}</option>
        {districts.map((item) => <option key={item}>{item}</option>)}
      </select></label>
      <label>{labels.date}<input className="field" type="date" name="date" defaultValue={date} max={today} /></label>
      <button className="button button-accent self-end">{labels.filter}</button>
    </fieldset>
  </form>;
}
