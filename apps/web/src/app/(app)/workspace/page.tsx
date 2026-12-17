import type { Metadata } from 'next';
import type { SavedRecord } from '@resqyn/shared';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { WorkspaceView } from '@/components/workspace/workspace-view';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Workspace' };

export default async function WorkspacePage() {
  const records = await api<SavedRecord[]>('/workspace');
  return (
    <>
      <TopBar title="Workspace" />
      <Page>
        <ScreenHeading
          title="Workspace"
          description="Keep saved records and private research notes together."
        />
        <WorkspaceView initial={records} />
      </Page>
    </>
  );
}
