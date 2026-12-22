import { useEffect } from 'react';
import type { AppSettings } from '../types';

type InterfaceSize = AppSettings['uiScale'];

const SIZES = [1, 1.15, 1.3];

// 1440p stays at 100%; windows on a 4K monitor get a larger interface
const sizeForWindow = (width: number) => {
  if (width >= 3400) return 1.3;
  if (width >= 3000) return 1.15;
  return 1;
};

// Zooms the interface to the size from Settings and changes it with Ctrl +, Ctrl - and Ctrl 0
export const useInterfaceSize = (size: InterfaceSize, onChange: (size: InterfaceSize) => void) => {
  const isAuto = !size || size === 'auto';
  const zoom = () => (isAuto ? sizeForWindow(window.outerWidth) : Number(size));

  useEffect(() => {
    if (!window.resonaWindow) return; // in a browser there is no zoom to set
    const apply = () => window.resonaWindow!.setZoom(zoom());
    apply();
    if (!isAuto) return;
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [size]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const current = Math.max(0, SIZES.indexOf(zoom()));
      const choose = (index: number) => onChange(String(SIZES[index]) as InterfaceSize);
      if (e.key === '=' || e.key === '+') choose(Math.min(SIZES.length - 1, current + 1));
      else if (e.key === '-') choose(Math.max(0, current - 1));
      else if (e.key === '0') onChange('auto');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [size]);
};
