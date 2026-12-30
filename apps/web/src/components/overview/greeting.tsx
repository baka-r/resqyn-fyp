'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => {};

function partOfDay(): string {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

/** The greeting follows the visitor's own clock, which the server does not know. */
export function Greeting({ name }: { name: string }) {
  const greeting = useSyncExternalStore(never, partOfDay, () => 'Welcome');
  return (
    <>
      {greeting}, {name}
    </>
  );
}
