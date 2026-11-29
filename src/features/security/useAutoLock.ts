import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getSettings } from '@/db/repositories/meta';
import { lockApp } from '@/security/useVault';

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

/**
 * Locks after the configured inactivity time – also when the app was in the background
 * for longer than that (iOS suspends timers in the background).
 */
export function useAutoLock(enabled: boolean): void {
  const settings = useLiveQuery(getSettings, []);
  const minutes = settings?.autoLockMinutes ?? 5;

  useEffect(() => {
    if (!enabled || minutes <= 0) return;
    const timeout = minutes * 60_000;
    let lastActivity = Date.now();
    const onActivity = () => (lastActivity = Date.now());
    const check = () => {
      if (Date.now() - lastActivity >= timeout) lockApp();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check();
      else lastActivity = Math.min(lastActivity, Date.now());
    };
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(check, 15_000);
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, [enabled, minutes]);
}

/** Blurs the content while the app is in the background (app switcher snapshots). */
export function usePrivacyShield(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const apply = () => document.documentElement.classList.toggle('privacy-shield', document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', apply);
    window.addEventListener('pagehide', apply);
    return () => {
      document.removeEventListener('visibilitychange', apply);
      window.removeEventListener('pagehide', apply);
      document.documentElement.classList.remove('privacy-shield');
    };
  }, [enabled]);
}
