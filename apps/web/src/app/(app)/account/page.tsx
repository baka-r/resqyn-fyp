import type { Metadata } from 'next';
import { AccountForm } from '@/components/account/account-form';
import { DeleteAccount } from '@/components/account/delete-account';
import { Page } from '@/components/shell/page';
import { ScreenHeading } from '@/components/shell/screen-heading';
import { TopBar } from '@/components/shell/top-bar';
import { Card } from '@/components/ui/card';
import { Shield } from '@/components/ui/icons';
import { getCurrentUser } from '@/lib/api';

export const metadata: Metadata = { title: 'Account settings' };

export default async function AccountPage() {
  const user = await getCurrentUser();
  return (
    <>
      <TopBar title="Account settings" />
      <Page>
        <ScreenHeading
          title="Account settings"
          description="Manage your profile, password and account privacy."
        />
        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_366px]">
          <AccountForm displayName={user.displayName} email={user.email} />
          <div className="flex flex-col gap-4">
            <aside
              aria-labelledby="privacy-heading"
              className="rounded-xl border border-line bg-subtle p-6"
            >
              <div className="flex items-center gap-3">
                <Shield aria-hidden="true" className="size-6 text-ink" strokeWidth={1.75} />
                <h2 id="privacy-heading" className="text-[18px] font-semibold leading-7 text-ink">
                  Privacy notice
                </h2>
              </div>
              <p className="mt-[14px] text-[14px] leading-[22px] text-ink">
                Your workspace contains your saved records and private research notes.
              </p>
              <p className="mt-[15px] text-[12px] leading-[18px] text-ink-secondary">
                Private notes are never used by the AI. Avoid entering sensitive personal or health
                information.
              </p>
              <p className="mt-[17px] text-[12px] leading-[18px] text-ink-secondary">
                Review the privacy policy for details about data storage, retention and deletion.
              </p>
            </aside>
            <Card className="p-6">
              <h2 className="text-[18px] font-semibold leading-7 text-ink">Delete account</h2>
              <p className="mt-[14px] text-[12px] leading-[18px] text-ink-secondary">
                Review your saved records and private notes before deleting your account.
              </p>
              <DeleteAccount />
            </Card>
          </div>
        </div>
      </Page>
    </>
  );
}
