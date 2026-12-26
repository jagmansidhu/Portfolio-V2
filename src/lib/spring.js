/**
 * A value that eases to its target with no overshoot and can be sent somewhere else at any moment
 * without a jolt, because it keeps its speed. `rate` is how eager it is: 10 settles in about half a second.
 */
export function spring(value, rate) {
  return { value, target: value, speed: 0, rate };
}

/** Moves a spring on by `dt` seconds. Returns whether it is still moving. */
export function step(s, dt) {
  const off = s.value - s.target;
  if (Math.abs(off) < 0.0004 && Math.abs(s.speed) < 0.004) {
    s.value = s.target;
    s.speed = 0;
    return false;
  }
  const decay = Math.exp(-s.rate * dt);
  const push = (s.speed + s.rate * off) * dt;
  s.value = s.target + (off + push) * decay;
  s.speed = (s.speed - s.rate * push) * decay;
  return true;
}

export function snap(s, value = s.target) {
  s.value = value;
  s.target = value;
  s.speed = 0;
}
