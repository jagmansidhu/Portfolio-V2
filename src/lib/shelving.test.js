import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bookKey, bookSize, groupBooks, shelve } from './shelving.js';

const { books } = JSON.parse(readFileSync(new URL('../../content/portfolio-content.json', import.meta.url)));

test('every order keeps every book once', () => {
  for (const order of ['read', 'length', 'written', 'colour']) {
    const keys = groupBooks(books, order).flatMap((g) => g.books.map(bookKey));
    assert.equal(new Set(keys).size, books.length, order);
    assert.equal(keys.length, books.length, order);
  }
});

test('reading comes first, then newest years, undated, up next', () => {
  const labels = groupBooks(books, 'read').map((g) => g.label);
  assert.deepEqual(labels, ['Reading now', '2026', '2025', '2024', '2023', '2022', 'Undated', 'Up next']);
});

test('books stay on the shelf and never overlap', () => {
  for (const width of [300, 700, 1160])
    for (const order of ['read', 'length', 'written', 'colour']) {
      const groups = groupBooks(books, order);
      const { spots, shelves } = shelve(groups, { width });
      const ends = Array(shelves).fill(0);
      for (const book of groups.flatMap((g) => g.books)) {
        const size = bookSize(book).width;
        const { x, shelf } = spots.get(bookKey(book));
        assert.ok(x - size / 2 >= ends[shelf] - 0.01, `${book.title} overlaps (${width} ${order})`);
        assert.ok(x + size / 2 <= width + 0.01, `${book.title} falls off (${width} ${order})`);
        ends[shelf] = x + size / 2;
      }
    }
});
