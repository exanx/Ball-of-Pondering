import { useMemo } from 'react';

interface StarSpec {
  id: number;
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
  opacity: number;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface StarfieldProps {
  accentRgba: string;
}

export function Starfield({ accentRgba }: StarfieldProps) {
  const stars = useMemo<StarSpec[]>(() => {
    const rng = seededRandom(4219);
    return Array.from({ length: 58 }, (_, i) => ({
      id: i,
      left: `${(rng() * 100).toFixed(2)}%`,
      top: `${(rng() * 100).toFixed(2)}%`,
      size: rng() > 0.85 ? 2.5 : rng() > 0.5 ? 1.75 : 1.25,
      delay: `${(rng() * 6).toFixed(2)}s`,
      duration: `${(4.5 + rng() * 5.5).toFixed(2)}s`,
      opacity: 0.25 + rng() * 0.55,
    }));
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* Subtle atmospheric glow behind the orb */}
      <div
        className="absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] md:w-[760px] md:h-[760px] rounded-full opacity-50 dark:opacity-45 transition-all duration-700"
        style={{
          background: `radial-gradient(circle, ${accentRgba} 0%, transparent 66%)`,
          filter: 'blur(42px)',
        }}
      />

      {/* Twinkling starfield visible in dark mode */}
      <div className="hidden dark:block absolute inset-0">
        {stars.map((star) => (
          <span
            key={star.id}
            className="absolute rounded-full bg-white"
            style={{
              left: star.left,
              top: star.top,
              width: `${star.size}px`,
              height: `${star.size}px`,
              opacity: star.opacity,
              animation: `star-twinkle ${star.duration} ease-in-out ${star.delay} infinite`,
            }}
          />
        ))}
      </div>

      {/* Subtle warm radial vignette in light mode */}
      <div
        className="block dark:hidden absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.85) 0%, rgba(238,235,227,0.35) 65%, transparent 100%)',
        }}
      />
    </div>
  );
}
