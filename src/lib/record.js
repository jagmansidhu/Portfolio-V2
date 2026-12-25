/**
 * The geometry of a record. Lengths are in disc radii, with the spindle at 0,0 and y pointing down.
 * A track runs inwards as a spiral at the real 33⅓ rpm, so a 30 second preview is about 17 turns.
 */

export const TURN = 60 / (100 / 3); // seconds
export const LOUD_RATE = 100; // samples a second, set by scripts/cut-grooves.mjs
export const TONE_RATE = 25;
const OUTER = 0.955;
const INNER = 0.37;

export const PIVOT = { x: 1.04, y: -0.92 };
const ARM = 1.27;
const REACH = Math.hypot(PIVOT.x, PIVOT.y);
const HOME = Math.atan2(-PIVOT.y, -PIVOT.x); // from the pivot towards the spindle

const clamp01 = (n) => Math.min(1, Math.max(0, n));

export const grooveRadius = (t, duration) => OUTER - (OUTER - INNER) * clamp01(t / duration);
export const grooveGap = (duration) => ((OUTER - INNER) * TURN) / duration;

/** Which way the arm points, in radians, when its needle sits at a radius. */
export function armAngle(radius) {
  return HOME - Math.acos((REACH ** 2 + ARM ** 2 - radius ** 2) / (2 * REACH * ARM));
}
export const ARM_REST = armAngle(1.16);
export const ARM_LENGTH = ARM;

/** Where the needle sits round the disc, in radians. It drifts as the arm swings in. */
export function needleAngle(radius) {
  const a = armAngle(radius);
  return Math.atan2(PIVOT.y + ARM * Math.sin(a), PIVOT.x + ARM * Math.cos(a));
}

/** Where a moment is cut on the disc itself. Discs turn clockwise, so the cut winds the other way. */
export const grooveAngle = (t) => (-t / TURN) * Math.PI * 2;

/** How far the disc has turned to bring a moment under the needle. */
export const discAngle = (t, duration) => needleAngle(grooveRadius(t, duration)) - grooveAngle(t);

export function decodeGroove(groove) {
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const loud = bytes(groove.loud);
  return { loud, tone: bytes(groove.tone), duration: loud.length / LOUD_RATE };
}

/** Value from 0 to 1 at a moment, blended between samples. */
export function sample(list, rate, t) {
  const at = Math.min(list.length - 1, Math.max(0, t * rate));
  const i = Math.floor(at);
  const next = list[Math.min(i + 1, list.length - 1)];
  return (list[i] + (next - list[i]) * (at - i)) / 255;
}

/** Average loudness in each of `n` equal slices, for a small waveform. */
export function waveform(loud, n) {
  return Array.from({ length: n }, (_, i) => {
    const slice = loud.subarray(Math.floor((i * loud.length) / n), Math.floor(((i + 1) * loud.length) / n));
    return slice.reduce((sum, v) => sum + v, 0) / (slice.length || 1) / 255;
  });
}
