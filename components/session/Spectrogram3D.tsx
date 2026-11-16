import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { audioService } from '../../services/audio';

const COLS = 96;          // frequency bands, log-spaced
const ROWS = 72;          // time slices; the newest is in front
const F_LO = 70, F_HI = 6000;
const DB_FLOOR = -95, DB_TOP = -20;
const FPS = 30;           // a new slice every ~33 ms is smooth enough and keeps the GPU idle-ish

// CSS colour (oklch tokens included) to a three.js colour, through a 1px canvas
const cssColor = (token: string) => {
  const probe = document.createElement('span');
  probe.style.color = `var(${token})`;
  document.body.appendChild(probe);
  const c = document.createElement('canvas').getContext('2d')!;
  c.fillStyle = getComputedStyle(probe).color;
  probe.remove();
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); // canvas gives sRGB; three works in linear
};

// Live 3D waterfall of the voice's frequencies: left to right low to high, back to front older to newer
export const Spectrogram3D: React.FC = () => {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 5.2, 9.2);
    camera.lookAt(0, 0.5, -0.6);

    const W = 9, D = 6, AMP = 1.25;
    const geo = new THREE.PlaneGeometry(W, D, COLS - 1, ROWS - 1);
    geo.rotateX(-Math.PI / 2); // lies flat; vertex rows run from back (oldest) to front (newest)
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(COLS * ROWS * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const low = cssColor('--bg-app').lerp(cssColor('--col-primary'), 0.05); // blending is linear, so a little goes a long way
    const mid = cssColor('--col-primary');
    const high = cssColor('--col-primary').lerp(cssColor('--text-main'), 0.55);
    const surface = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
    const wire = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: mid, wireframe: true, transparent: true, opacity: 0.07 }));
    scene.add(surface, wire);

    // Which FFT bins feed each log-spaced band
    const analyser = audioService.getAnalyser();
    const ctxRate = analyser?.context.sampleRate ?? 48000;
    const fft = new Float32Array(analyser?.frequencyBinCount ?? 2048);
    const binHz = ctxRate / ((analyser?.frequencyBinCount ?? 2048) * 2);
    const bands = Array.from({ length: COLS + 1 }, (_, i) => Math.round((F_LO * Math.pow(F_HI / F_LO, i / COLS)) / binHz));
    const heights = new Float32Array(COLS * ROWS);
    const tmp = new THREE.Color();

    const paint = () => {
      for (let i = 0; i < COLS * ROWS; i++) {
        const h = heights[i];
        pos.setY(i, h * AMP);
        if (h < 0.55) tmp.copy(low).lerp(mid, h / 0.55);
        else tmp.copy(mid).lerp(high, (h - 0.55) / 0.45);
        // Older rows fade toward the floor colour so the front reads first
        tmp.lerp(low, 0.55 * (1 - Math.floor(i / COLS) / (ROWS - 1)));
        colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
      }
      pos.needsUpdate = true;
      (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    };

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let raf = 0, last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 1000 / FPS) return;
      last = t;
      heights.copyWithin(0, COLS); // every row moves one step back
      const a = audioService.getAnalyser();
      if (a) {
        a.getFloatFrequencyData(fft);
        const front = (ROWS - 1) * COLS;
        for (let c = 0; c < COLS; c++) {
          let peak = -Infinity;
          for (let b = bands[c]; b <= Math.max(bands[c], bands[c + 1] - 1) && b < fft.length; b++) peak = Math.max(peak, fft[b]);
          heights[front + c] = Math.max(0, Math.min(1, (peak - DB_FLOOR) / (DB_TOP - DB_FLOOR)));
        }
      }
      paint();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      geo.dispose();
      (surface.material as THREE.Material).dispose();
      (wire.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="h-full flex flex-col min-h-0">
      <div ref={box} className="flex-1 min-h-0 relative">
        {failed && <p className="absolute inset-0 grid place-items-center text-[13px] text-text-muted">3D view isn’t available on this graphics card.</p>}
      </div>
      <div className="mt-1 flex justify-between font-mono tabular-nums text-[11px] text-text-muted" aria-hidden="true">
        <span>{F_LO} Hz</span><span>low → high frequency, newest in front</span><span>{F_HI / 1000} kHz</span>
      </div>
    </div>
  );
};
