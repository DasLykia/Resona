import { useEffect, useRef } from 'react';

const E5 = 659.25;
const B5 = 987.77;
const C5 = 523.25;
const G5 = 783.99;

// A soft two-note chime when an exercise ends, and a rising three-note one when the routine is done
export const useChime = (volume: number) => {
  const context = useRef<AudioContext | null>(null);

  // Closed a moment after the session ends, so the final chime can ring out
  useEffect(
    () => () => {
      const ctx = context.current;
      if (ctx) window.setTimeout(() => ctx.close(), 2000);
    },
    [],
  );

  return (moment: 'next' | 'finished' = 'next') => {
    if (volume <= 0) return;
    const ctx = context.current ?? (context.current = new AudioContext());
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 2600;
    lowpass.connect(ctx.destination);

    const notes = moment === 'finished' ? [C5, E5, G5] : [E5, B5];
    notes.forEach((hz, i) => {
      const start = ctx.currentTime + 0.02 + i * 0.13;
      const isLastOfThree = i === 2;
      playNote(ctx, lowpass, hz, start, isLastOfThree ? 1.4 : 0.9, volume);
    });
  };
};

// A sine tone with a touch of its octave for warmth. Fading in and out keeps it free of clicks.
const playNote = (
  ctx: AudioContext,
  output: AudioNode,
  hz: number,
  start: number,
  seconds: number,
  volume: number,
) => {
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(0.22 * volume, start + 0.015);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  envelope.connect(output);

  const tones = [
    { frequency: hz, level: 1 },
    { frequency: hz * 2, level: 0.12 },
  ];
  for (const { frequency, level } of tones) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.value = level;
    oscillator.connect(gain).connect(envelope);
    oscillator.start(start);
    oscillator.stop(start + 1.5);
  }
};
