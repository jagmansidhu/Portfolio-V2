import assert from 'node:assert/strict';
import test from 'node:test';
import { readColor } from './color.js';

test('a colour reads the same however the build has written it', () => {
  const near = (text, expected) =>
    readColor(text).forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 0.005, `${text}: ${v} is not ${expected[i]}`));
  for (const text of ['#fff', '#ffff', '#ffffff', '#ffffffff', 'rgba(255, 255, 255, 1)', ' rgb(255 255 255)']) near(text, [1, 1, 1, 1]);
  for (const text of ['rgba(255, 255, 255, 0.12)', '#ffffff1f', 'rgba(255,255,255,.12)']) near(text, [1, 1, 1, 0.12]);
  for (const text of ['rgba(0, 0, 0, 0.6)', '#0009', '#00000099']) near(text, [0, 0, 0, 0.6]);
  near('#151515', [21 / 255, 21 / 255, 21 / 255, 1]);
});
