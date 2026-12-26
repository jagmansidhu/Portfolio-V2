/** Where every book stands. Pure, so the page only has to move books to what this returns. */

export const BOARD = 26;
const COVER_GAP = 22;
const LABEL_GAP = 10;
const HEADROOM = 38;
const LEAD_SIZE = 1.45;
const LEAD_GAP = 36;
const COVER_RATIO = 0.65;

/** Also the book's name in a link. */
export const bookKey = (book) => book.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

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

/**
 * Stands books face out in one run, left to right and down, spread so full shelves reach both ends.
 * With `lead` (a width in px) the first group stands alone on the top shelf instead, larger, and to the right if
 * that leaves space beside it.
 * @returns {{ spots: Map<string, {x: number, y: number, size: number}>,
 *   boards: {y: number, labels: {text: string, x: number, width: number}[]}[], height: number }}
 * x is the centre of a book and y the board it stands on.
 */
export function shelve(groups, { width, scale = 1, top = 0, lead = 0 }) {
  const spots = new Map();
  const boards = [];
  const across = (book) => bookSize(book, scale).width;
  const tallest = (books) => Math.max(...books.map((b) => bookSize(b, scale).height));
  const minGap = COVER_GAP * scale;
  let y = top;

  const stand = (row, { gap, x = 0, size = 1 }) => {
    const labels = [];
    row.forEach(({ book, label }, i) => {
      // A group that runs on from the shelf above is named again.
      if (label && (i === 0 || row[i - 1].label !== label)) labels.push({ text: label, x });
      const w = across(book) * size;
      spots.set(bookKey(book), { x: x + w / 2, y, size });
      x += w + gap;
    });
    labels.forEach((l, i) => {
      l.width = (labels[i + 1]?.x ?? width) - l.x - LABEL_GAP;
    });
    boards.push({ y, labels });
    y += BOARD;
  };

  const run = groups.flatMap(({ label, books }) => books.map((book) => ({ book, label })));

  if (lead) {
    const row = run.splice(0, groups[0].books.length);
    const gaps = (row.length - 1) * LEAD_GAP;
    const natural = row.reduce((sum, { book }) => sum + across(book), 0);
    const size = Math.min(LEAD_SIZE / scale, (lead - gaps) / natural);
    y += tallest(row.map((r) => r.book)) * size + HEADROOM;
    stand(row, { gap: LEAD_GAP, x: lead < width ? width - natural * size - gaps : 0, size });
  }

  const rows = [];
  let used = Infinity;
  for (const item of run) {
    const w = across(item.book);
    if (used + minGap + w > width) {
      rows.push([]);
      used = -minGap;
    }
    rows.at(-1).push(item);
    used += minGap + w;
  }

  const rise = run.length ? tallest(run.map((r) => r.book)) + HEADROOM : 0;
  let gap = minGap;
  rows.forEach((row, i) => {
    const spare = width - row.reduce((sum, { book }) => sum + across(book), 0);
    const full = row.length > 1 ? spare / (row.length - 1) : 0;
    // The last shelf keeps the spacing of the one above rather than stretching a few books.
    gap = i === rows.length - 1 && i > 0 ? Math.min(gap, full) : Math.min(full, minGap * 3);
    y += rise;
    stand(row, { gap });
  });

  return { spots, boards, height: y };
}
