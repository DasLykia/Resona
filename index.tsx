import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { loadSessions } from './services/storage';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

const root = ReactDOM.createRoot(rootElement);
const start = (sessions: React.ComponentProps<typeof App>['initialSessions'], loadFailed = false) =>
  root.render(
    <React.StrictMode>
      <App initialSessions={sessions} loadFailed={loadFailed} />
    </React.StrictMode>,
  );
navigator.storage?.persist?.().catch(() => {}); // never cleared to free disk space
loadSessions().then(
  s => start(s),
  e => {
    console.error('Sessions could not be loaded', e);
    start([], true);
  },
);
