import { useEffect, useState } from 'react';
import type { UpdateInfo } from 'velopack';
import { version } from '../package.json';

// The installed version, and a newer one if there is any
export const useUpdates = (checkOnStartup: boolean, setStatus: (status: string) => void) => {
  const [appVersion, setAppVersion] = useState(version);
  const [available, setAvailable] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    if (!window.velopackApi) return;
    window.velopackApi.getVersion().then(setAppVersion);
    if (!checkOnStartup) return;
    window.velopackApi
      .checkForUpdates()
      .then(update => {
        if (update) setAvailable(update);
      })
      .catch(console.error);
  }, []);

  // The button already says "Install and restart", so this doesn't ask again
  const install = async (update: UpdateInfo | null = available) => {
    if (!update || !window.velopackApi) return;
    setStatus('Downloading update…');
    try {
      await window.velopackApi.downloadUpdates(update);
      await window.velopackApi.applyUpdates(update);
    } catch (e) {
      console.error('Update failed', e);
      setStatus('Update failed. Try again from Settings');
    }
  };

  return { appVersion, available, install };
};
