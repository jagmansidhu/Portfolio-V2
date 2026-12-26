/** The path a book takes from one spot on the shelves to another. */

const STEPS = 32;
const LANE = 85; // px of depth between books that pass each other
const LANES = 6;
const PROPS = ['x', 'y', 'z', 'size', 'rx', 'ry', 'rz'];

// Eases away and lands softly, with no jerk at either end.
const travel = (p) => p ** 3 * (10 - 15 * p + 6 * p ** 2);
const hump = (p) => Math.sin(Math.PI * p) ** 1.4;

export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/** Longer trips take longer, but not in proportion, so everything lands within a beat. */
export const flightTime = (from, to) => 560 + 380 * Math.min(1, distance(from, to) / 1300);

/**
 * Where a book is `p` (0 to 1) of the way there. It lifts clear of the boards before it moves far,
 * leans into the way it's going, and straightens as it lands. Higher lanes pass in front.
 */
export function pose(from, to, p, lane = 0) {
  const e = travel(p);
  const far = Math.min(1, distance(from, to) / 700);
  const side = Math.sign(to.x - from.x) * Math.min(1, Math.abs(to.x - from.x) / 400);
  const up = hump(p);
  const lean = Math.sin(Math.PI * p) * (1 - p) * 1.7;
  const between = Object.fromEntries(PROPS.map((k) => [k, (from[k] ?? 0) + ((to[k] ?? 0) - (from[k] ?? 0)) * e]));

  return {
    ...between,
    // Up and down waits until the book is out from between the boards, and ends before it goes back in.
    y: from.y + (to.y - from.y) * travel(Math.min(1, Math.max(0, (p - 0.13) / 0.74))) - up * 26 * far,
    z: between.z + up * (175 + 90 * far + lane * LANE),
    rx: between.rx - up * 9 * far,
    ry: between.ry + lean * 26 * side,
    rz: between.rz + lean * 5 * side,
  };
}

export function toTransform({ x, y, z, size = 1, rx = 0, ry = 0, rz = 0 }) {
  return `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale3d(${size}, ${size}, ${size})`;
}

const touching = (a, b, sizeA, sizeB) =>
  Math.abs(a.x - b.x) < (sizeA.w * a.size + sizeB.w * b.size) / 2 &&
  a.y - sizeA.h * a.size < b.y &&
  b.y - sizeB.h * b.size < a.y;

/**
 * Gives each flight a lane, so that no two books cross at the same depth.
 * @param {{from, to, start: number, time: number, w: number, h: number}[]} flights
 */
export function assignLanes(flights) {
  const lanes = [];
  const end = Math.max(...flights.map((f) => f.start + f.time));
  const paths = flights.map((f) =>
    Array.from({ length: STEPS + 1 }, (_, i) =>
      pose(f.from, f.to, Math.min(1, Math.max(0, ((i / STEPS) * end - f.start) / f.time)))
    )
  );
  paths.forEach((path, i) => {
    const taken = new Set();
    for (let j = 0; j < i; j++) {
      if (path.some((at, n) => touching(at, paths[j][n], flights[i], flights[j]))) taken.add(lanes[j]);
    }
    let lane = 0;
    while (taken.has(lane) && lane < LANES - 1) lane++;
    lanes.push(lane);
  });
  return lanes;
}

export function flightFrames(from, to, lane) {
  return Array.from({ length: STEPS + 1 }, (_, i) => ({ transform: toTransform(pose(from, to, i / STEPS, lane)) }));
}
