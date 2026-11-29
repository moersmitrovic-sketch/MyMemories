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

function StartupError() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg px-8 text-center text-text">
      <h1 className="text-[22px] font-semibold">MyMemories konnte nicht starten</h1>
      <p className="mt-2 max-w-sm text-[15px] text-muted">
        Der lokale Speicher ist nicht verfügbar. Bitte den privaten Modus beenden, Speicherplatz freigeben und die App neu
        öffnen. Deine Daten wurden nicht verändert.
      </p>
    </div>
  );
}

// Never run inside a foreign frame (clickjacking, see public/theme-init.js).
if (window.top === window.self) {
  const root = createRoot(document.getElementById('root')!);
  bootstrap()
    .then(() =>
      root.render(
        <StrictMode>
          <App />
        </StrictMode>,
      ),
    )
    .catch((error: unknown) => {
      console.error('Datenbank konnte nicht geöffnet werden', error instanceof Error ? error.name : 'unknown');
      root.render(<StartupError />);
    });
}
