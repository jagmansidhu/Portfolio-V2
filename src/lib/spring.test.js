import assert from 'node:assert/strict';
import test from 'node:test';
import { spring, step } from './spring.js';

const run = (s, frames, dt = 1 / 60) => {
  const seen = [];
  for (let i = 0; i < frames; i++) {
    step(s, dt);
    seen.push(s.value);
  }
  return seen;
};

test('a spring arrives, without passing its target', () => {
  const s = spring(0, 10);
  s.target = 1;
  const seen = run(s, 120);
  assert.ok(Math.max(...seen) <= 1);
  assert.equal(s.value, 1);
  assert.equal(step(s, 1 / 60), false);
});

test('it moves the same at any frame rate', () => {
  const [slow, fast] = [spring(0, 10), spring(0, 10)];
  slow.target = fast.target = 1;
  run(slow, 6, 1 / 30);
  run(fast, 24, 1 / 120);
  assert.ok(Math.abs(slow.value - fast.value) < 1e-6);
});

test('turned round part way, it slows before it goes back', () => {
  const s = spring(0, 10);
  s.target = 1;
  run(s, 9);
  const [at, speed] = [s.value, s.speed];
  s.target = 0;
  step(s, 1 / 240);
  assert.ok(s.value > at, 'still carried forward');
  assert.ok(s.speed < speed);
});
