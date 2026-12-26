import assert from 'node:assert/strict';
import test from 'node:test';
import { assignLanes, flightFrames, flightTime, pose, toTransform } from './flight.js';

const from = { x: 100, y: 400, z: -40, size: 1.4 };
const to = { x: 900, y: 1100, z: -30, size: 1 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('a flight starts and ends exactly in place', () => {
  for (const [p, spot] of [[0, from], [1, to]]) {
    const at = pose(from, to, p);
    for (const k of ['x', 'y', 'z', 'size']) close(at[k], spot[k]);
    for (const k of ['rx', 'ry', 'rz']) close(at[k], 0);
  }
  assert.equal(flightFrames(from, to).at(-1).transform.match(/-?[\d.]+px/)[0], '900px');
});

test('a book never cuts through a board', () => {
  // Half the depth of the thickest book, and the least space above one. Boards end at z 0.
  const [HALF, HEADROOM] = [54, 38];
  const down = [{ x: 100, y: 400, z: -HALF - 14, size: 1 }, { x: 900, y: 1100, z: -HALF - 14, size: 1 }];
  for (const [a, b] of [down, [...down].reverse()]) {
    const [upper, lower] = a.y < b.y ? [a, b] : [b, a];
    for (let p = 0; p <= 1; p += 0.005) {
      const at = pose(a, b, p);
      // Its foot is below the upper board's surface, or its head above the lower bay.
      const overlaps = at.y > upper.y + 0.5 && at.y < lower.y - HEADROOM;
      if (overlaps) assert.ok(at.z > HALF, `z ${at.z.toFixed(1)} at ${p.toFixed(3)}, y ${at.y.toFixed(0)}`);
    }
  }
});

test('a flight turned round in mid-air carries on from where it was', () => {
  const caught = pose(from, to, 0.4);
  const back = pose(caught, from, 0);
  for (const k of ['x', 'y', 'z', 'size', 'rx', 'ry', 'rz']) close(back[k], caught[k]);
});

test('books that cross fly at different depths, and others share', () => {
  const size = { w: 150, h: 230, start: 0, time: 900 };
  const spot = (x, y = 300) => ({ x, y, z: -30, size: 1 });
  const swap = [
    { from: spot(100), to: spot(900), ...size },
    { from: spot(900), to: spot(100), ...size },
    { from: spot(100, 1500), to: spot(400, 1500), ...size },
  ];
  assert.deepEqual(assignLanes(swap), [0, 1, 0]);
});

test('no trip takes longer than a second', () => {
  assert.ok(flightTime(from, { x: 9000, y: 9000 }) < 1000);
  assert.match(toTransform(to), /^translate3d\(900px, 1100px, -30px\)/);
});
