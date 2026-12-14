/** A CSV cell: quoted; text that looks like a formula is prefixed so spreadsheets never run it. */
export function csvCell(v: unknown): string {
  let s = Array.isArray(v) ? v.join('; ') : v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
