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
    <Tabs key={initial} defaultValue={initial} className="mt-[8px]">
      <TabsList className="gap-[28px] overflow-x-auto px-1">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="publications">Publications</TabsTrigger>
        <TabsTrigger value="studies">Studies</TabsTrigger>
        <TabsTrigger value="coverage">Coverage</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="pt-[17px]">
        {overview}
      </TabsContent>
      <TabsContent value="publications" className="pt-[17px]">
        {publications}
      </TabsContent>
      <TabsContent value="studies" className="pt-[17px]">
        {studies}
      </TabsContent>
      <TabsContent value="coverage" className="pt-[17px]">
        {coverage}
      </TabsContent>
    </Tabs>
  );
}
