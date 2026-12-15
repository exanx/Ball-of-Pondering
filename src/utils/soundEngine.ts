import type { SoundStyle } from '../types/pondering';

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!audioContext) {
    audioContext = new AudioCtx();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {
      // Autoplay policies may block until user gesture completes.
    });
  }
  return audioContext;
}

const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  peakGain: number,
  startOffset = 0
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.04);
}

export function playPonderSound(style: SoundStyle = 'random'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const chosen: Exclude<SoundStyle, 'random'> =
      style === 'random'
        ? (['chime', 'harp', 'bell'] as const)[Math.floor(Math.random() * 3)]
        : style;

    const baseFreq =
      PENTATONIC_HZ[Math.floor(Math.random() * (PENTATONIC_HZ.length - 2))];

    if (chosen === 'chime') {
      playTone(ctx, baseFreq * 1.5, 0.9, 'sine', 0.06, 0);
      playTone(ctx, baseFreq * 2.0, 1.15, 'triangle', 0.025, 0.055);
    } else if (chosen === 'harp') {
      playTone(ctx, baseFreq, 0.75, 'triangle', 0.055, 0);
      playTone(ctx, baseFreq * 1.25, 0.85, 'sine', 0.045, 0.07);
      playTone(ctx, baseFreq * 1.5, 1.05, 'sine', 0.035, 0.14);
    } else {
      playTone(ctx, baseFreq * 0.5, 1.4, 'sine', 0.07, 0);
      playTone(ctx, baseFreq, 1.0, 'sine', 0.03, 0.01);
      playTone(ctx, baseFreq * 2.01, 0.6, 'sine', 0.012, 0.015);
    }
  } catch {
    // Gracefully ignore audio errors on restricted devices.
  }
}

export function playSaveSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playTone(ctx, 523.25, 0.25, 'sine', 0.045, 0);
    playTone(ctx, 659.25, 0.35, 'sine', 0.04, 0.06);
  } catch {
    // Ignore audio errors.
  }
}
