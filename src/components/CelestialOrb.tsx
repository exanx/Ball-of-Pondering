import { useEffect, useRef, useState } from 'react';
import type { OrbTheme } from '../types/pondering';
import {
  createGlassOrbScene,
  type GlassOrbController,
} from '../three/glassOrbScene';

interface FloatingGlyph {
  id: number;
  emoji: string;
  fx: number;
  startX: number;
}

interface CelestialOrbProps {
  orbTheme: OrbTheme;
  tapCount: number;
  lastEmoji: string;
  liquidGlassEnabled: boolean;
  animationsEnabled: boolean;
  isDark: boolean;
  onPonder: () => void;
}

export function CelestialOrb({
  orbTheme,
  tapCount,
  lastEmoji,
  liquidGlassEnabled,
  animationsEnabled,
  isDark,
  onPonder,
}: CelestialOrbProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GlassOrbController | null>(null);

  const onPonderRef = useRef(onPonder);
  onPonderRef.current = onPonder;

  const latestOptionsRef = useRef({
    orbTheme,
    tapCount,
    liquidGlassEnabled,
    animationsEnabled,
    isDark,
  });
  latestOptionsRef.current = {
    orbTheme,
    tapCount,
    liquidGlassEnabled,
    animationsEnabled,
    isDark,
  };

  const [webglFallback, setWebglFallback] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [floaters, setFloaters] = useState<FloatingGlyph[]>([]);
  const prevTapRef = useRef(tapCount);
  const nextIdRef = useRef(1);

  // Mount Three.js 3D glass orb once on an isolated container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const controller = createGlassOrbScene(mountEl, latestOptionsRef.current, {
      onTapOrb: () => onPonderRef.current(),
      onDragStateChange: (dragging) => setIsDragging(dragging),
      onContextLost: () => setWebglFallback(true),
      onContextRestored: () => setWebglFallback(false),
      onFatalError: () => setWebglFallback(true),
    });

    controllerRef.current = controller;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        controller.resize();
      });
      observer.observe(mountEl);
    }

    const onWindowResize = () => controller.resize();
    window.addEventListener('resize', onWindowResize);

    return () => {
      window.removeEventListener('resize', onWindowResize);
      observer?.disconnect();
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Push reactive props into the Three.js scene
  useEffect(() => {
    controllerRef.current?.updateOptions({
      orbTheme,
      tapCount,
      liquidGlassEnabled,
      animationsEnabled,
      isDark,
    });
  }, [orbTheme, tapCount, liquidGlassEnabled, animationsEnabled, isDark]);

  // Subtle topic emoji drift above the globe on ponder
  useEffect(() => {
    if (tapCount === prevTapRef.current) return;
    prevTapRef.current = tapCount;

    if (!animationsEnabled || !lastEmoji) return;

    const glyph: FloatingGlyph = {
      id: nextIdRef.current++,
      emoji: lastEmoji,
      fx: (Math.random() - 0.5) * 96,
      startX: 34 + Math.random() * 32,
    };
    setFloaters((prev) => [...prev.slice(-4), glyph]);
    const floaterTimer = window.setTimeout(() => {
      setFloaters((prev) => prev.filter((f) => f.id !== glyph.id));
    }, 1950);

    return () => window.clearTimeout(floaterTimer);
  }, [tapCount, lastEmoji, animationsEnabled]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPonder();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="3D glass orb — tap to ponder or drag to rotate"
      data-orb-theme={orbTheme.id}
      data-tap-count={tapCount}
      data-liquid-glass={String(liquidGlassEnabled)}
      data-webgl-ready={String(!webglFallback)}
      className={`relative flex items-center justify-center w-[268px] h-[268px] sm:w-[318px] sm:h-[318px] rounded-full select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9d8df1] ${
        isDragging ? 'cursor-grabbing' : 'cursor-pointer'
      }`}
    >
      {/* Ambient chromatic glow behind the 3D stage (no backdrop-filter) */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full opacity-40 transition-all duration-700"
        style={{
          background: `radial-gradient(circle, ${orbTheme.glowRgba} 0%, transparent 66%)`,
          filter: 'blur(22px)',
        }}
        aria-hidden="true"
      />

      {/* Dedicated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className="relative z-10 w-full h-full"
        aria-hidden={webglFallback}
      />

      {/* Fallback styled glass orb if WebGL context is unavailable */}
      {webglFallback && (
        <button
          type="button"
          onClick={onPonder}
          aria-label="Tap the orb to reveal a random fact or thought"
          className="absolute z-20 w-[190px] h-[190px] sm:w-[220px] sm:h-[220px] rounded-full cursor-pointer transition-transform active:scale-95"
          style={{
            background: `radial-gradient(circle at 36% 28%, ${orbTheme.orbCore} 0%, ${orbTheme.orbMid} 44%, ${orbTheme.orbEdge} 100%)`,
            boxShadow: `0 0 0 1.5px rgba(255,255,255,0.38) inset, 0 0 48px ${orbTheme.glowRgba}`,
          }}
        />
      )}

      {/* Floating topic glyph */}
      {animationsEnabled &&
        floaters.map((f) => (
          <span
            key={f.id}
            className="pointer-events-none absolute top-4 text-2xl animate-floater-drift z-20"
            style={
              {
                left: `${f.startX}%`,
                '--fx': `${f.fx}px`,
              } as React.CSSProperties
            }
            aria-hidden="true"
          >
            {f.emoji}
          </span>
        ))}
    </div>
  );
}
