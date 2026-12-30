import type { Metadata } from 'next';
import { AccountForm } from '@/components/account/account-form';
import { DeleteAccount } from '@/components/account/delete-account';
import { Page, PageHeader } from '@/components/shell/page';
import { TopBar } from '@/components/shell/top-bar';
import { Card } from '@/components/ui/card';
import { Shield } from '@/components/ui/icons';
import { getCurrentUser } from '@/lib/api';

export const metadata: Metadata = { title: 'Account settings' };

export default async function AccountPage() {
  const user = await getCurrentUser();
  return (
    <>
      <TopBar title="Account" back="/overview" />
      <Page>
        <PageHeader
          title="Account settings"
          description={
            <>
              <span className="max-md:hidden">
                Manage your profile, password and account privacy.
              </span>
              <span className="md:hidden">Profile, password and privacy.</span>
            </>
          }
        />
        <div className="grid grid-cols-1 items-start gap-4 md:mt-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <AccountForm displayName={user.displayName} email={user.email} />
          <div className="flex flex-col gap-4">
            <aside
              aria-labelledby="privacy-heading"
              className="rounded-xl border border-line bg-surface p-5"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-10 items-center justify-center rounded-md bg-brand-subtle text-brand"
                >
                  <Shield className="size-5" />
                </span>
                <h2 id="privacy-heading" className="text-[16px] font-semibold leading-6 text-ink">
                  Privacy notice
                </h2>
              </div>
              <p className="mt-3 text-[14px] leading-[22px] text-ink">
                Your saved records and private research notes are visible only to you.
              </p>
              <p className="mt-2 text-[13px] leading-5 text-ink-secondary">
                Private notes are never used by the AI. Avoid entering sensitive personal or health
                information. Deleting your account removes your profile, saved records and notes.
              </p>
            </aside>
            <Card className="border-danger/40 p-5">
              <h2 className="text-[16px] font-semibold leading-6 text-danger">Delete account</h2>
              <p className="mt-2 text-[13px] leading-5 text-ink-secondary">
                Removes your saved records and notes.
              </p>
              <DeleteAccount />
            </Card>
          </div>
        </div>
      </Page>
    </>
  );
}
