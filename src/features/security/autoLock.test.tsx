import { act, render } from '@testing-library/react';
import { useAutoLock } from './useAutoLock';
import { deleteAllData } from '@/services/dataManagement';
import { updateSettings } from '@/db/repositories/meta';
import { getVaultState, initVault, setupProtection } from '@/security/vault';

function Probe() {
  useAutoLock(true);
  return null;
}

beforeEach(async () => {
  await deleteAllData();
  await initVault();
  await setupProtection(null, 'Sonne-Berg-Kaffee-Fluss');
  await updateSettings({ autoLockMinutes: 1 });
});

afterEach(() => vi.useRealTimers());

describe('auto lock', () => {
  it('locks after the configured inactivity', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    render(<Probe />);
    await act(() => new Promise((r) => setTimeout(r, 50))); // settings loaded (setTimeout stays real)
    act(() => vi.advanceTimersByTime(30_000));
    expect(getVaultState().status).toBe('unlocked');
    act(() => vi.advanceTimersByTime(45_000));
    expect(getVaultState().status).toBe('locked');
  });

  it('activity postpones the lock', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    render(<Probe />);
    await act(() => new Promise((r) => setTimeout(r, 50)));
    act(() => vi.advanceTimersByTime(50_000));
    act(() => void window.dispatchEvent(new Event('pointerdown')));
    act(() => vi.advanceTimersByTime(40_000));
    expect(getVaultState().status).toBe('unlocked');
  });
});
