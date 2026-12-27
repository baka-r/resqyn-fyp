/** "2020 - 2026", "2020 or later", "Up to 2015" or "Any". */
export function yearRangeLabel(from: string, to: string): string {
  if (from && to) return from === to ? from : `${from} - ${to}`;
  if (from) return `${from} or later`;
  if (to) return `Up to ${to}`;
  return 'Any';
}
