import { describe, expect, it } from 'vitest';
import {
  badgeText,
  entryBadge,
  isActive,
  isEntryActive,
  NAV,
  navFor,
  sidebarPreference,
} from './nav';

const entry = (id: string) => NAV.flatMap((s) => s.entries).find((e) => e.id === id)!;

describe('navigation model', () => {
  it('shows the admin section to administrators only', () => {
    expect(navFor(false).map((s) => s.title)).toEqual(['Work', 'Modules']);
    expect(navFor(true).map((s) => s.title)).toEqual(['Work', 'Modules', 'Admin']);
  });

  it('marks a link for its own page and the pages under it', () => {
    expect(isActive('/discover/fabry-disease', '/discover')).toBe(true);
    expect(isActive('/discovery', '/discover')).toBe(false);
    expect(isEntryActive('/studies', entry('evidence'))).toBe(true);
    expect(isEntryActive('/dashboard', entry('evidence'))).toBe(false);
  });

  it('gives a group the badge of its children, capped at 99+', () => {
    expect(entryBadge(entry('administration'))).toBe('pendingLinks');
    expect(badgeText({ pendingLinks: 1064 }, 'pendingLinks')).toBe('99+');
    expect(badgeText({ saved: 3 }, 'saved')).toBe('3');
    expect(badgeText({ saved: 0 }, 'saved')).toBeNull();
  });

  it('accepts only known sidebar preferences', () => {
    expect(sidebarPreference('collapsed')).toBe('collapsed');
    expect(sidebarPreference('<script>')).toBe('auto');
    expect(sidebarPreference(undefined)).toBe('auto');
  });
});
