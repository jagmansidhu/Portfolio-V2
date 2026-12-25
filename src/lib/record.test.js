import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ARM_LENGTH, PIVOT, armAngle, decodeGroove, discAngle, grooveAngle, grooveRadius, sample, waveform } from './record.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));

test('the needle always lands on the moment being played', () => {
  const duration = 30;
  for (let t = 0; t <= duration; t += 0.37) {
    const radius = grooveRadius(t, duration);
    const arm = armAngle(radius);
    const needle = [PIVOT.x + ARM_LENGTH * Math.cos(arm), PIVOT.y + ARM_LENGTH * Math.sin(arm)];
    const spun = grooveAngle(t) + discAngle(t, duration);
    assert.ok(Math.abs(needle[0] - radius * Math.cos(spun)) < 1e-9, `x at ${t}`);
    assert.ok(Math.abs(needle[1] - radius * Math.sin(spun)) < 1e-9, `y at ${t}`);
  }
});

test('sampling blends between values and holds at the ends', () => {
  const list = Uint8Array.of(0, 255);
  assert.equal(sample(list, 1, 0.5), 0.5);
  assert.equal(sample(list, 1, -3), 0);
  assert.equal(sample(list, 1, 99), 1);
  assert.deepEqual(waveform(Uint8Array.of(0, 0, 255, 255), 2), [0, 1]);
});

test('every track has a groove and colours', () => {
  const grooves = read('../../content/grooves.json');
  for (const track of read('../../content/portfolio-content.json').music.tracks) {
    assert.ok(decodeGroove(grooves[track.deezerId]).duration > 20, `run npm run grooves: ${track.title}`);
    assert.equal(track.colors.length, 2, track.title);
  }
});
