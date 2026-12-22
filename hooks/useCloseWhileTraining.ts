import { useEffect, useState } from 'react';
import { AppState } from '../types';
import type { TrainingSessionControls } from './useTrainingSession';

// Closing the window during a session asks first, and saves what was recorded before the page unloads
export const useCloseWhileTraining = (session: TrainingSessionControls) => {
  const [asking, setAsking] = useState(false);
  const training = session.state === AppState.TRAINING;
  useEffect(() => {
    window.resonaWindow?.setBusy?.(training);
  }, [session.state]);
  useEffect(() => window.resonaWindow?.onCloseRequested?.(() => setAsking(true)), []);

  const endAndClose = async () => {
    setAsking(false);
    if (session.kind === 'check') await session.discard(AppState.IDLE);
    else await session.finish();
    await new Promise(resolve => setTimeout(resolve, 300)); // time to write the changes to disk
    window.resonaWindow?.closeNow();
  };
  return { asking, endAndClose, keepTraining: () => setAsking(false) };
};
