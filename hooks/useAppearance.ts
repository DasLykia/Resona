import { useEffect, useLayoutEffect, useState } from 'react';
import { THEMES } from '../constants';
import type { AppSettings } from '../types';

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

const useSystemDark = () => {
  const [dark, setDark] = useState(() => darkQuery().matches);
  useEffect(() => {
    const query = darkQuery();
    const onChange = (e: MediaQueryListEvent) => setDark(e.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return dark;
};

// Sets light or dark mode and the two accent colours. index.css derives every other colour from those.
export const useAppearance = ({ theme, colorTheme, customColors }: AppSettings) => {
  const systemDark = useSystemDark();
  const systemMode = systemDark ? 'dark' : 'light';
  const mode = theme === 'system' ? systemMode : theme;
  const palette = THEMES[colorTheme] || THEMES.violet;
  const { primary, secondary } = (colorTheme === 'custom' && customColors) || palette;

  // A layout effect, so the colours are in place before the first paint
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.mode = mode;
    root.style.setProperty('--accent-src', primary);
    root.style.setProperty('--accent2-src', secondary);
    root.classList.toggle('mica', !!window.resonaWindow);
  }, [mode, primary, secondary]);

  // The window's own background follows as well
  useEffect(() => {
    window.resonaWindow?.setTheme(theme);
  }, [theme]);
};
