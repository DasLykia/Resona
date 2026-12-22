import confetti from 'canvas-confetti';

// Confetti needs hex colours, while the theme's are CSS variables: paint one pixel and read it back
const themeColor = (variable: string) => {
  const probe = document.createElement('span');
  probe.style.color = `var(${variable})`;
  document.body.appendChild(probe);
  const canvas = document.createElement('canvas').getContext('2d')!;
  canvas.fillStyle = getComputedStyle(probe).color;
  probe.remove();
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
  return '#' + [r, g, b].map(value => value.toString(16).padStart(2, '0')).join('');
};

// Waits a moment, so the page behind has come in first
export const celebrate = (options: confetti.Options) => {
  const colors = ['--col-primary', '--col-secondary', '--text-main'].map(themeColor);
  window.setTimeout(() => confetti({ ...options, colors, disableForReducedMotion: true }), 350);
};
