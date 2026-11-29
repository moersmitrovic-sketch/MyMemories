import { Outlet, useLocation } from 'react-router';
import { useEffect } from 'react';
import { TabBar } from './TabBar';
import { QuickAddProvider } from './QuickAdd';

export function AppShell() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <QuickAddProvider>
      <div className="min-h-dvh pt-safe">
        <main className="mx-auto w-full max-w-2xl px-safe pb-[calc(env(safe-area-inset-bottom)+6.5rem)]">
          <Outlet />
        </main>
        <TabBar />
      </div>
    </QuickAddProvider>
  );
}
