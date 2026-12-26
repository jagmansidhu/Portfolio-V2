import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { STRIDE, bookMesh } from './bookModel.js';
import { bookSize } from './shelving.js';

const { books } = JSON.parse(readFileSync(new URL('../../content/portfolio-content.json', import.meta.url)));

test('every book is a sound shape of its own size', () => {
  for (const book of books) {
    const mesh = bookMesh(book);
    const { width, height, depth } = bookSize(book);
    assert.equal(mesh.length % (STRIDE * 3), 0, 'whole triangles');
    assert.ok(mesh.every(Number.isFinite), book.title);
    const range = (at) => {
      const list = mesh.filter((_, i) => i % STRIDE === at);
      return [Math.min(...list), Math.max(...list)];
    };
    const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${book.title}: ${a} is not ${b}`);
    near(range(0)[1], width / 2);
    near(range(1)[0], -height);
    near(range(1)[1], 0);
    near(range(2)[0], -depth / 2);
    near(range(2)[1], depth / 2);
    for (let i = 0; i < mesh.length; i += STRIDE) near(Math.hypot(mesh[i + 3], mesh[i + 4], mesh[i + 5]), 1);
  }
});
