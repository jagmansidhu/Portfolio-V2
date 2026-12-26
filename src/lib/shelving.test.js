import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { bookKey, bookSize, groupBooks, shelve } from './shelving.js';

const { books } = JSON.parse(readFileSync(new URL('../../content/portfolio-content.json', import.meta.url)));

test('every order keeps every book once', () => {
  for (const order of ['read', 'length', 'written']) {
    const keys = groupBooks(books, order).flatMap((g) => g.books.map(bookKey));
    assert.equal(new Set(keys).size, books.length, order);
    assert.equal(keys.length, books.length, order);
  }
});

test('reading comes first, then newest years, undated, up next', () => {
  const labels = groupBooks(books, 'read').map((g) => g.label);
  assert.deepEqual(labels, ['Reading now', '2026', '2025', '2024', '2023', '2022', 'Undated', 'Up next']);
});

test('books stay on their boards and never overlap', () => {
  for (const [width, scale] of [[300, 0.7], [350, 0.7], [700, 1], [1160, 1]])
    for (const order of ['read', 'length', 'written'])
      for (const lead of [0, width * 0.6]) {
        const where = `(${width} ${order} ${lead})`;
        const groups = groupBooks(books, order);
        const { spots, boards, height } = shelve(groups, { width, scale, lead });
        const ends = new Map(boards.map((b) => [b.y, 0]));
        for (const book of groups.flatMap((g) => g.books)) {
          const { x, y, size } = spots.get(bookKey(book));
          const half = (bookSize(book, scale).width * size) / 2;
          assert.ok(x - half >= ends.get(y) - 0.01, `${book.title} overlaps ${where}`);
          assert.ok(x + half <= width + 0.01, `${book.title} falls off ${where}`);
          ends.set(y, x + half);
        }
        assert.ok([...ends.values()].every((end) => end > 0), `empty shelf ${where}`);
        assert.ok(boards.every((b) => b.y < height), `board below the room ${where}`);
      }
});

test('every shelf says what is on it, and labels never collide', () => {
  const groups = groupBooks(books, 'read');
  const { boards } = shelve(groups, { width: 350, scale: 0.7, lead: 350 });
  for (const { labels } of boards) {
    assert.ok(labels.length > 0);
    labels.forEach((l, i) => assert.ok(!labels[i + 1] || l.x + l.width < labels[i + 1].x));
  }
  assert.deepEqual([...new Set(boards.flatMap((b) => b.labels.map((l) => l.text)))], groups.map((g) => g.label));
});

test('every book has its cover saved', () => {
  const covers = JSON.parse(readFileSync(new URL('../../content/covers.json', import.meta.url)));
  for (const book of books) {
    const saved = covers[bookKey(book)];
    assert.ok(saved?.blur && saved.edge, `run npm run covers: ${book.title}`);
    assert.ok(existsSync(new URL(`../../public${saved.cover}`, import.meta.url)), saved.cover);
  }
});

test('every book has its own link', () => {
  assert.equal(new Set(books.map(bookKey)).size, books.length);
});
