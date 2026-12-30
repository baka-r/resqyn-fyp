/**
 * Record tables turn into a list of cards below 1024px. The table elements and roles stay, so it
 * is still read as a table.
 */
export const cardTable = {
  shell: 'max-lg:overflow-visible max-lg:border-0 max-lg:bg-transparent',
  table: 'max-lg:block',
  head: 'max-lg:sr-only',
  body: 'max-lg:flex max-lg:flex-col max-lg:gap-3',
  row: 'max-lg:relative max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-2 max-lg:rounded-xl max-lg:border max-lg:border-line max-lg:bg-surface max-lg:p-4 max-lg:first:border-t',
  cell: 'max-lg:block max-lg:border-0 max-lg:p-0',
  /** Stretches the row's main link over the whole card. */
  stretched: 'max-lg:after:absolute max-lg:after:inset-0',
  /** The first cell of the selected row carries a bar. */
  marker: 'lg:border-l-[3px] lg:border-transparent',
  markerOn: 'lg:border-brand',
};

/** For tables of facts: below 768px each row is a card and each cell is "label: value". */
export const factTable = {
  shell: 'max-md:overflow-visible max-md:border-0 max-md:bg-transparent',
  table: 'max-md:block max-md:min-w-0',
  head: 'max-md:sr-only',
  body: 'max-md:flex max-md:flex-col max-md:gap-3',
  row: 'max-md:block max-md:rounded-xl max-md:border max-md:border-line max-md:bg-surface max-md:px-4 max-md:py-2 max-md:first:border-t',
  cell: 'max-md:flex max-md:items-center max-md:justify-between max-md:gap-4 max-md:px-0 max-md:py-1.5 max-md:text-right max-md:before:text-left max-md:before:text-ink-secondary max-md:before:content-[attr(data-label)]',
};
