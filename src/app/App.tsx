import { useMemo } from 'react';
import { RouterProvider } from 'react-router';
import { ThemeProvider } from './theme';
import { createAppRouter } from './router';
import { UpdatePrompt } from './UpdatePrompt';

export function App() {
  const router = useMemo(() => createAppRouter(), []);
  return (
    <ThemeProvider>
      <RouterProvider router={router} />
      <UpdatePrompt />
    </ThemeProvider>
  );
}
