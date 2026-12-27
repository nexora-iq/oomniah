const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Coordinates for the fictional on-screen bow, in CSS pixels relative to the stage. */
export function aimPull(start, point, anchor, target) {
  const forward = Math.atan2(target.y - anchor.y, target.x - anchor.x);
  const x = start.x - point.x, y = start.y - point.y;
  const axial = x * Math.cos(forward) + y * Math.sin(forward);
  if (axial <= 0) return {length: 0, angle: forward};
  const sideways = y * Math.cos(forward) - x * Math.sin(forward);
  return {
    length: Math.min(57, Math.hypot(x, y)),
    angle: forward + clamp(Math.atan2(sideways, axial + 10), -.75, .75),
  };
}

export function pointOnLine(point, angle, distance) {
  return {x: point.x + Math.cos(angle) * distance, y: point.y + Math.sin(angle) * distance};
}

/** Sweep the tip all the way to the seal plane, even when a browser skips a frame. */
export function sealImpact(tip, angle, seal, tolerance) {
  const dy = Math.sin(angle);
  if (dy > -.01) return null;
  const distance = (seal.y - tip.y) / dy;
  if (distance < 0) return null;
  const cross = pointOnLine(tip, angle, distance);
  return Math.abs(cross.x - seal.x) <= tolerance ? {x: seal.x, y: seal.y} : null;
}

export const minimumDraw = 16;
