export interface MoteSeed {
  radius: number;
  theta: number;
  phi: number;
  speedTheta: number;
  speedPhi: number;
  scale: number;
  phase: number;
}

export function isTapGesture(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  maxDistancePx = 6
): boolean {
  const dx = endX - startX;
  const dy = endY - startY;
  return Math.hypot(dx, dy) <= maxDistancePx;
}

export function computeOrbTapImpulse(
  currentPulse: number,
  boost = 1.0,
  maxPulse = 1.45
): number {
  return Math.min(maxPulse, Math.max(0, currentPulse) + boost);
}

export function buildMoteSeeds(count = 48, seed = 7919): MoteSeed[] {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  const nextRand = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };

  return Array.from({ length: count }, () => ({
    radius: 0.42 + nextRand() * 0.5,
    theta: nextRand() * Math.PI * 2,
    phi: Math.acos(2 * nextRand() - 1),
    speedTheta: (0.25 + nextRand() * 0.55) * (nextRand() > 0.5 ? 1 : -1),
    speedPhi: (0.12 + nextRand() * 0.3) * (nextRand() > 0.5 ? 1 : -1),
    scale: 0.015 + nextRand() * 0.022,
    phase: nextRand() * Math.PI * 2,
  }));
}
