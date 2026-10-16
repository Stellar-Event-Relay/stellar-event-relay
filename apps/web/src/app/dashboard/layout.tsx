'use client';

import { DashboardProviders, useAuth } from '@/components/providers';
import { DashboardShell } from '@/components/dashboard-shell';
import { LoginPanel } from '@/components/login-panel';
import { Spinner } from '@/components/ui';

function Gate({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();

  if (status === 'checking') {
    return (
      <div className="grid min-h-screen place-items-center bg-ink-950">
        <Spinner className="size-5" />
      </div>
    );
  }

  if (status === 'anonymous') {
    return <LoginPanel />;
  }

  return <DashboardShell>{children}</DashboardShell>;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardProviders>
      <Gate>{children}</Gate>
    </DashboardProviders>
  );
}
