/** What the command palette offers for a query. Pure, so it can be tested without a browser. */

export interface PaletteDisease {
  slug: string;
  name: string;
  synonyms: string[];
}

export interface PalettePage {
  href: string;
  label: string;
}

export interface PaletteItem {
  id: string;
  label: string;
  href: string;
}

export interface PaletteGroup {
  title: 'Go to' | 'Actions';
  items: PaletteItem[];
}

const matches = (text: string, query: string) => text.toLowerCase().includes(query);

export function paletteGroups(
  query: string,
  { pages, diseases }: { pages: PalettePage[]; diseases: PaletteDisease[] },
): PaletteGroup[] {
  const text = query.trim();
  const needle = text.toLowerCase();
  const page = (entry: PalettePage): PaletteItem => ({
    id: `page:${entry.href}`,
    label: entry.label,
    href: entry.href,
  });

  if (!needle) {
    return [{ title: 'Go to', items: pages.map(page) }];
  }

  const goTo: PaletteItem[] = pages.filter((p) => matches(p.label, needle)).map(page);
  const found = diseases
    .filter((d) => [d.name, ...d.synonyms].some((term) => matches(term, needle)))
    .slice(0, 3);
  for (const [index, disease] of found.entries()) {
    const slug = encodeURIComponent(disease.slug);
    goTo.push({
      id: `disease:${disease.slug}`,
      label: `${disease.name} profile`,
      href: `/discover/${slug}`,
    });
    // The record lists are offered for the best match only, to keep the list short.
    if (index === 0) {
      goTo.push(
        {
          id: `publications:${disease.slug}`,
          label: `Publications about ${disease.name}`,
          href: `/publications?disease=${slug}`,
        },
        {
          id: `studies:${disease.slug}`,
          label: `Studies about ${disease.name}`,
          href: `/studies?disease=${slug}`,
        },
      );
    }
  }

  const q = encodeURIComponent(text);
  const actions: PaletteItem[] = [
    {
      id: 'search:publications',
      label: `Search publications for “${text}”`,
      href: `/publications?q=${q}`,
    },
    { id: 'search:studies', label: `Search studies for “${text}”`, href: `/studies?q=${q}` },
    { id: 'search:diseases', label: `Search diseases for “${text}”`, href: `/discover?q=${q}` },
    { id: 'saved', label: 'Open saved records', href: '/workspace' },
  ];

  return [
    ...(goTo.length > 0 ? [{ title: 'Go to' as const, items: goTo }] : []),
    { title: 'Actions', items: actions },
  ];
}
