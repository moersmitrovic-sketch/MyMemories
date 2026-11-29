/**
 * Protection against repeated wrong PIN/password entries (pure policy).
 *
 * Note: the counter lives in the local database. It slows down guessing inside the app,
 * but cannot stop an attacker who copies the database (see SECURITY.md).
 */

export interface LockoutState {
  failedAttempts: number;
  /** Timestamp until which no further attempt is accepted */
  lockedUntil: number;
  /** After too many failures the PIN is disabled until the password is used */
  pinBlocked: boolean;
}

export const INITIAL_LOCKOUT: LockoutState = { failedAttempts: 0, lockedUntil: 0, pinBlocked: false };

/** Free attempts before delays start. */
export const FREE_ATTEMPTS = 4;
/** Failures after which only the password unlocks. */
export const PIN_BLOCK_AFTER = 10;

const DELAYS_SECONDS = [30, 60, 5 * 60, 15 * 60, 60 * 60];

/** Delay after the n-th failed attempt (1-based) in milliseconds. */
export function delayAfter(failedAttempts: number): number {
  if (failedAttempts <= FREE_ATTEMPTS) return 0;
  const index = Math.min(failedAttempts - FREE_ATTEMPTS - 1, DELAYS_SECONDS.length - 1);
  return DELAYS_SECONDS[index]! * 1000;
}

export function registerFailure(state: LockoutState, now: number): LockoutState {
  const failedAttempts = state.failedAttempts + 1;
  return {
    failedAttempts,
    lockedUntil: now + delayAfter(failedAttempts),
    pinBlocked: state.pinBlocked || failedAttempts >= PIN_BLOCK_AFTER,
  };
}

export function remainingLockMs(state: LockoutState, now: number): number {
  return Math.max(0, state.lockedUntil - now);
}

export function formatWait(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  if (seconds < 60) return `${seconds} Sekunden`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? '1 Minute' : `${minutes} Minuten`;
}
