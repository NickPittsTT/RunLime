import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { FilterSheet, NO_FILTERS, type RaceFilters } from '@/components/FilterSheet';
import type { Area } from '@/lib/regions';

// Build 13, Part 2 item 7 (owner, 26 Dec 2026): Areas folds and shows how many are chosen; nothing chosen is lost.
const areas = ['Port of Spain', 'Arima', 'Tobago'].map((name, i) => ({ id: `r${i}`, name })) as Area[];
const latest = { value: NO_FILTERS };
const keep = (v: RaceFilters) => { latest.value = v; };
function Sheet({ start = NO_FILTERS, list = areas }: { start?: RaceFilters; list?: Area[] | null }) {
  const [value, setValue] = useState(start);
  const [open, setOpen] = useState(true);
  return <FilterSheet open={open} value={value} areas={list} onChange={(v) => { keep(v); setValue(v); }} onClose={() => { setOpen(false); setTimeout(() => setOpen(true), 0); }} />;
}
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const chip = (name: string) => fireEvent.press(screen.getByText(new RegExp(`${name}$`)));

it('starts closed with its count; Distances and More are open', () => {
  render(<Sheet start={{ ...NO_FILTERS, regionIds: ['r1'] }} />);
  expect(screen.getByRole('button', { name: 'Areas, 1 chosen' }).props.accessibilityState).toEqual({ expanded: false });
  expect(screen.queryByText('Tobago')).toBeNull();
  expect(screen.getByText('Distances')).toBeTruthy();
  expect(screen.getByText('Free entry')).toBeTruthy();
});
it('one, several, all, none; the choices stay when it closes and opens', () => {
  render(<Sheet />);
  press('Areas, 0 chosen');
  chip('Arima');
  chip('Tobago');
  expect(latest.value.regionIds).toEqual(['r1', 'r2']);
  press('Areas, 2 chosen');
  expect(screen.queryByText(/Tobago$/)).toBeNull();
  expect(latest.value.regionIds).toEqual(['r1', 'r2']);
  press('Areas, 2 chosen');
  chip('Arima');
  expect(latest.value.regionIds).toEqual(['r2']);
  fireEvent.press(screen.getAllByText('Select all')[0]!);
  expect(latest.value.regionIds).toEqual(['r0', 'r1', 'r2']);
  expect(screen.getByRole('button', { name: 'Areas, 3 chosen' })).toBeTruthy();
  fireEvent.press(screen.getAllByText('Clear all')[0]!);
  expect(latest.value.regionIds).toEqual([]);
});
it('Clear all at the bottom also clears a closed Areas; other choices do not touch it', () => {
  render(<Sheet start={{ ...NO_FILTERS, regionIds: ['r0', 'r2'] }} />);
  chip('Free entry');
  expect(latest.value).toMatchObject({ regionIds: ['r0', 'r2'], freeOnly: true });
  fireEvent.press(screen.getAllByText('Clear all').at(-1)!);
  expect(latest.value).toEqual(NO_FILTERS);
  expect(screen.getByRole('button', { name: 'Areas, 0 chosen' })).toBeTruthy();
});
it.each([[null], [[]]])('no areas to show (%j): no empty heading', (list) => {
  render(<Sheet list={list as Area[] | null} />);
  expect(screen.queryByTestId('fold-areas')).toBeNull();
});
