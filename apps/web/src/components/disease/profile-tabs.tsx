'use client';

import type { ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

/** Overview / Publications / Studies / Coverage. Panels are rendered on the server. */
export function ProfileTabs({
  initial,
  overview,
  publications,
  studies,
  coverage,
}: {
  initial: 'overview' | 'publications' | 'studies' | 'coverage';
  overview: ReactNode;
  publications: ReactNode;
  studies: ReactNode;
  coverage: ReactNode;
}) {
  return (
    <Tabs key={initial} defaultValue={initial} className="mt-4">
      <TabsList className="gap-5 md:gap-7">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="publications">Publications</TabsTrigger>
        <TabsTrigger value="studies">Studies</TabsTrigger>
        <TabsTrigger value="coverage">Coverage</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="pt-4">
        {overview}
      </TabsContent>
      <TabsContent value="publications" className="pt-4">
        {publications}
      </TabsContent>
      <TabsContent value="studies" className="pt-4">
        {studies}
      </TabsContent>
      <TabsContent value="coverage" className="pt-4">
        {coverage}
      </TabsContent>
    </Tabs>
  );
}
