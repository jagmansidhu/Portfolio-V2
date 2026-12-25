/** Where every book stands. Pure, so the page only has to move books to what this returns. */

export const BOARD = 26;
const COVER_GAP = 22;
const COVER_RATIO = 0.65;

export const bookKey = (book) => book.title;

/** Books are as thick as they are long, plus enough board to print a title on the spine. */
export function bookSize(book, scale = 1) {
  const height = book.height * 1.12 * scale;
  return { height, width: height * COVER_RATIO, depth: (19 + book.pages * 0.07) * scale };
}

export function writtenLabel(year) {
  return year < 0 ? `Around ${-year} BC` : String(year);
}

export function groupBooks(books, order) {
  if (order === 'length') {
    return bucket(
      [...books].sort((a, b) => b.pages - a.pages),
      (b) => (b.pages >= 500 ? '500 pages and up' : b.pages >= 250 ? '250 to 499' : 'Under 250')
    );
  }
  if (order === 'written') {
    return bucket(
      [...books].sort((a, b) => a.published - b.published),
      ({ published: y }) =>
        y < 0 ? 'Antiquity' : y < 1900 ? '1800s' : y < 1950 ? '1900 to 1949' : y < 2000 ? '1950 to 1999' : '2000 on'
    );
  }
  if (order === 'colour') {
    return [{ label: '', books: [...books].sort((a, b) => hueRank(a.spineColor) - hueRank(b.spineColor)) }];
  }
  const rank = (b) => (b.status === 'reading' ? 1e5 : b.status === 'want' ? -1 : (b.year ?? 0));
  return bucket(
    [...books].sort((a, b) => rank(b) - rank(a) || a.title.localeCompare(b.title)),
    (b) => (b.status === 'reading' ? 'Reading now' : b.status === 'want' ? 'Up next' : String(b.year ?? 'Undated'))
  );
}

function bucket(sorted, labelOf) {
  const groups = [];
  for (const book of sorted) {
    const label = labelOf(book);
    if (groups.at(-1)?.label !== label) groups.push({ label, books: [] });
    groups.at(-1).books.push(book);
  }
  return groups;
}

/** Hue order, with near-greys sent to the end from light to dark. */
export function hueRank(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const c = max - Math.min(r, g, b);
  if (c < 0.12) return 1000 - max;
  const h = max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return h * 60;
}

/**
 * Stands books face out, keeping a group together when a fresh shelf would hold it.
 * @returns {{ spots: Map<string, {x: number, shelf: number}>,
 *   labels: {text: string, x: number, shelf: number}[], shelves: number }}
 * x is the centre of the book.
 */
export function shelve(groups, { width, scale = 1 }) {
  const spots = new Map();
  const labels = [];
  const gap = COVER_GAP * scale;
  const across = (book) => bookSize(book, scale).width;
  let shelf = 0;
  let x = 0;

  for (const { label, books } of groups) {
    const needed = books.reduce((sum, b) => sum + across(b) + gap, -gap);
    const room = width - x;
    if (x > 0 && (needed <= width ? needed > room : across(books[0]) > room)) {
      shelf += 1;
      x = 0;
    }
    if (label) labels.push({ text: label, x, shelf });

    for (const book of books) {
      const w = across(book);
      if (x > 0 && x + w > width) {
        shelf += 1;
        x = 0;
      }
      spots.set(bookKey(book), { x: x + w / 2, shelf });
      x += w + gap;
    }
  }

  return { spots, labels, shelves: shelf + 1 };
}
