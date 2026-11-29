import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { db, requestPersistentStorage } from './db/database';
import { getMeta, META_KEYS, setMeta } from './db/repositories/meta';
import { initVault } from './security/vault';
import './styles/index.css';

async function bootstrap() {
  await db.open();
  if (!(await getMeta<number>(META_KEYS.installedAt))) await setMeta(META_KEYS.installedAt, Date.now());
  await initVault();
  void requestPersistentStorage();
}

bootstrap()
  .catch((error: unknown) => console.error('Datenbank konnte nicht geöffnet werden', error instanceof Error ? error.name : error))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
