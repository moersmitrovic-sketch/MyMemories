import { useMemo } from 'react';
import { RouterProvider } from 'react-router';
import { ThemeProvider } from './theme';
import { createAppRouter } from './router';
import { UpdatePrompt } from './UpdatePrompt';
import { AppGate } from './AppGate';

export function App() {
  const router = useMemo(() => createAppRouter(), []);
  return (
    <ThemeProvider>
      <AppGate>
        <RouterProvider router={router} />
      </AppGate>
      <UpdatePrompt />
    </ThemeProvider>
  );
}
