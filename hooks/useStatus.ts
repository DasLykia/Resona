import { useEffect, useState } from 'react';

const VISIBLE_MS = 5000;

// A short note in the title bar that clears itself
export const useStatus = () => {
  const [status, setStatus] = useState<string>();
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(undefined), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [status]);
  return [status, setStatus] as const;
};
