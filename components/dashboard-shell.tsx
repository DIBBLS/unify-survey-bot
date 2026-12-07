'use client';

import type { ReactNode } from 'react';
import AppShell from '@/components/v2/AppShell';

export default function DashboardShell({
  userEmail,
  children,
}: {
  userEmail: string | null;
  children: ReactNode;
}) {
  return <AppShell userEmail={userEmail}>{children}</AppShell>;
}
