import { useSyncExternalStore } from 'react';
import { getVaultState, lockVault, subscribeVault, type VaultState } from './vault';

export function useVault(): VaultState {
  return useSyncExternalStore(subscribeVault, getVaultState, getVaultState);
}

/**
 * Locks the app. In the browser the page is reloaded afterwards so that no decrypted data,
 * object URLs or React state survive in memory (the hash route is kept).
 */
export function lockApp(): void {
  lockVault();
  if (import.meta.env.MODE !== 'test') window.location.reload();
}
