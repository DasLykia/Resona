import { useEffect, useState } from 'react';

// A min-width media query as a live flag, so layout and behaviour switch together
export const useMinWidth = (px: number) => {
  const q = `(min-width: ${px}px)`;
  const [on, setOn] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    setOn(m.matches);
    const change = (e: MediaQueryListEvent) => setOn(e.matches);
    m.addEventListener('change', change);
    return () => m.removeEventListener('change', change);
  }, [q]);
  return on;
};

// Tailwind's 2xl breakpoint
export const useWide = () => useMinWidth(1536);
