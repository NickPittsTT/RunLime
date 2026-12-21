'use client';
import { useActionState } from 'react';
import { Button, Input, Notice } from '@/components/ui';
import { saveSeasonOverride } from './actions';

export function SeasonForm({ season, name, year, from, to, overridden }: { season: string; name: string; year: number; from: string; to: string; overridden: boolean }) {
  const [state, action, pending] = useActionState(saveSeasonOverride, {});
  const id = `season-${season}-${year}`;
  return (
    <form action={action} className="py-4" aria-labelledby={`${id}-name`}>
      <h3 id={`${id}-name`} className="font-semibold">{name} {year}{overridden ? ' (moved by an admin)' : ''}</h3>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {state.ok && <Notice tone="success">{state.ok}</Notice>}
      <input type="hidden" name="season" value={season} />
      <input type="hidden" name="year" value={year} />
      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-sm">From<Input name="starts_on" type="date" defaultValue={from} required /></label>
        <label className="text-sm">To<Input name="ends_on" type="date" defaultValue={to} required /></label>
        <Button type="submit" variant="secondary" disabled={pending}>Save</Button>
        {overridden && <Button type="submit" name="reset" value="1" variant="secondary" disabled={pending} formNoValidate>Use the app’s dates</Button>}
      </div>
    </form>
  );
}
