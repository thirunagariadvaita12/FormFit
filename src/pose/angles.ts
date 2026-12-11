// Geometry helpers for the posture engine.
//
// IMPORTANT: all points here are in PIXELS, not MediaPipe's 0–1 normalized
// coordinates. Normalized x and y are scaled differently (a 1280×720 video has
// x stretched 16:9 vs y), so angles computed on normalized coords would be wrong.
// The PoseAnalyzer converts to pixels before calling anything in this file.

export interface Pt {
  x: number;
  y: number; // image coords: y grows DOWNWARD
}

const RAD_TO_DEG = 180 / Math.PI;

/** Angle in degrees between two vectors (0–180). */
export function angleBetween(v1: Pt, v2: Pt): number {
  const dot = v1.x * v2.x + v1.y * v2.y;
  const len = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (len === 0) return 0;
  // Clamp because floating-point error can give 1.0000001, and acos(>1) = NaN.
  const cos = Math.min(1, Math.max(-1, dot / len));
  return Math.acos(cos) * RAD_TO_DEG;
}

/**
 * Angle at joint B for points A–B–C, e.g. knee angle = angleAt(hip, knee, ankle).
 * It's the angle between the vectors B→A and B→C. 180° = straight limb.
 */
export function angleAt(a: Pt, b: Pt, c: Pt): number {
  return angleBetween({ x: a.x - b.x, y: a.y - b.y }, { x: c.x - b.x, y: c.y - b.y });
}

/**
 * How far the line from `from` to `to` leans away from straight up, in degrees.
 * 0° = `to` is directly above `from` (e.g. standing tall when from=hip, to=shoulder).
 * 90° = horizontal.
 */
export function angleFromVertical(from: Pt, to: Pt): number {
  const up = { x: 0, y: -1 }; // up is negative y in image coords
  return angleBetween({ x: to.x - from.x, y: to.y - from.y }, up);
}

/**
 * Signed vertical distance (px) of the hip from the straight line shoulder→ankle.
 * Positive = hip is ABOVE the line (piking). Negative = hip is BELOW (sagging).
 * Used for push-ups, where the body is roughly horizontal.
 */
export function hipOffsetFromLine(shoulder: Pt, hip: Pt, ankle: Pt): number {
  const dx = ankle.x - shoulder.x;
  if (Math.abs(dx) < 1e-6) return 0; // line is vertical: can't tell, say "on the line"
  const t = (hip.x - shoulder.x) / dx;
  const lineY = shoulder.y + t * (ankle.y - shoulder.y);
  return lineY - hip.y; // y grows downward, so "above" means smaller y
}

/** Moving average over the last N values, to calm down jittery angles. */
export class MovingAverage {
  private values: number[] = [];
  constructor(private size = 5) {}

  push(v: number): number {
    this.values.push(v);
    if (this.values.length > this.size) this.values.shift();
    return this.values.reduce((s, x) => s + x, 0) / this.values.length;
  }

  reset() {
    this.values = [];
  }
}
