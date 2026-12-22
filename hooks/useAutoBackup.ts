import { useEffect, useState } from 'react';
import type { AutoBackup } from '../types';
import { backupProblem, runAutoBackup } from '../services/backup';

const FIRST_CHECK_MS = 4000;
const CHECK_EVERY_MS = 60 * 60 * 1000;

// Saves a backup when one is due: shortly after opening, then checked every hour.
// Nothing changes while Resona is closed, so one that fell due then is made the next time it opens.
export const useAutoBackup = (
  auto: AutoBackup | undefined,
  allowed: boolean, // not during a session, the setup or the tour
  setStatus: (status: string) => void,
) => {
  const [lastRun, setLastRun] = useState<{ at: number; problem: string | null }>({
    at: 0,
    problem: null,
  });
  const [foldersChosen, setFoldersChosen] = useState(0);
  const active = !!auto?.everyDays && allowed;

  useEffect(() => {
    if (!active || !auto) return;
    const check = async () => {
      try {
        if (!(await runAutoBackup(auto))) return;
        setLastRun({ at: Date.now(), problem: null });
        setStatus('Backup saved');
      } catch (e) {
        console.error('Automatic backup failed', e);
        setLastRun({ at: Date.now(), problem: backupProblem(e) });
        setStatus('Automatic backup failed. See Settings › Backup');
      }
    };
    const first = window.setTimeout(check, FIRST_CHECK_MS);
    const hourly = window.setInterval(check, CHECK_EVERY_MS);
    return () => {
      clearTimeout(first);
      clearInterval(hourly);
    };
  }, [active, auto?.everyDays, auto?.keepDays, auto?.recordings, foldersChosen]);

  // A newly chosen folder is tried right away
  const onFolderChosen = () => {
    setLastRun({ at: Date.now(), problem: null });
    setFoldersChosen(n => n + 1);
  };
  return { lastRun, onFolderChosen };
};
