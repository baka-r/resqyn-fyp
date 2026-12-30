import type { Metadata } from 'next';
import type { SavedRecord } from '@resqyn/shared';
import { ExportLink, MobileExportLink } from '@/components/records/export-link';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { WorkspaceView } from '@/components/workspace/workspace-view';
import { api } from '@/lib/api';
import { single, type SearchParams } from '@/lib/research';

export const metadata: Metadata = { title: 'Saved records' };

const EXPORT = '/api/export/saved';

export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [records, params] = await Promise.all([api<SavedRecord[]>('/workspace'), searchParams]);
  return (
    <>
      <TopBar
        title="Saved records"
        mobileAction={
          records.length > 0 ? <MobileExportLink href={EXPORT} label="Export" /> : undefined
        }
      />
      <Page>
        <PageHeader
          title="Saved records"
          mobileHeading={false}
          description={
            <span className="max-md:hidden">Your saved records and private research notes.</span>
          }
          actions={
            records.length > 0 ? (
              <div className="hidden md:block">
                <ExportLink href={EXPORT} label="Export" />
              </div>
            ) : undefined
          }
        />
        <WorkspaceView initial={records} initialKey={single(params, 'record')} />
      </Page>
    </>
  );
}
