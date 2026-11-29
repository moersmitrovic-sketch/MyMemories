import type { ReactNode } from 'react';
import { useVault } from '@/security/useVault';
import { LockScreen } from '@/features/security/LockScreen';
import { useAutoLock, usePrivacyShield } from '@/features/security/useAutoLock';

/** Renders the app only when it is unprotected or unlocked. */
export function AppGate({ children }: { children: ReactNode }) {
  const { status } = useVault();
  useAutoLock(status === 'unlocked');
  usePrivacyShield(status === 'unlocked');
  if (status === 'loading') return <div className="fixed inset-0 bg-bg" aria-busy="true" />;
  if (status === 'locked') return <LockScreen />;
  return <>{children}</>;
}
