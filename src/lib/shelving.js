/** Where every book stands. Pure, so the page only has to move books to what this returns. */

export const BOARD = 26;
const COVER_GAP = 22;
const GROUP_GAP = 34; // extra space where one group ends and the next begins
const LABEL_GAP = 10;
const HEADROOM = 38;
const LEAD_SIZE = 1.45;
const LEAD_GAP = 30; // at least, between the larger books
const COVER_RATIO = 0.65;

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Also the book's name in a link. */
export const bookKey = (book) => slug(book.title);
export const groupId = (label) => `group-${slug(label)}`;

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
  const rank = (b) => (b.status === 'reading' ? 1e5 : b.status === 'want' ? 1e4 : (b.year ?? 0));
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

/** Splits `n` things into as few rows as will hold them, spread as evenly as possible. */
function balance(n, widthOf, width) {
  const fits = (i, j) => j - i === 1 || widthOf(i, j) <= width;
  let count = 0;
  for (let i = 0; i < n; count++) {
    let j = i + 1;
    while (j < n && fits(i, j + 1)) j++;
    i = j;
  }

  // best[r][j]: the least uneven way to put the first j things in r rows, and where its last row starts.
  const best = Array.from({ length: count + 1 }, () => Array(n + 1).fill(null));
  best[0][0] = { cost: 0, from: 0 };
  for (let row = 1; row <= count; row++) {
    for (let j = 1; j <= n; j++) {
      for (let i = 0; i < j; i++) {
        if (!best[row - 1][i] || !fits(i, j)) continue;
        const slack = (width - widthOf(i, j)) / Math.max(1, j - i - 1);
        const cost = best[row - 1][i].cost + slack ** 2;
        if (!best[row][j] || cost < best[row][j].cost) best[row][j] = { cost, from: i };
      }
    }
  }

  const rows = [];
  for (let row = count, j = n; row > 0; row--) {
    const { from } = best[row][j];
    rows.unshift([from, j]);
    j = from;
  }
  return rows;
}

/**
 * Stands books face out in one run, left to right and down, with every shelf about as full as the next.
 * With `lead` the first group stands larger on the top shelf, and the run carries on beside it.
 * @returns {{ spots: Map<string, {x: number, y: number, size: number}>,
 *   boards: {y: number, labels: {text: string, count: number, again: boolean, x: number, width: number}[]}[],
 *   height: number }}
 * x is the centre of a book and y the board it stands on.
 */
export function shelve(groups, { width, scale = 1, top = 0, lead = false }) {
  const run = groups.flatMap(({ label, books }) => books.map((book) => ({ book, label, count: books.length, size: 1 })));
  const spots = new Map();
  const boards = [];
  const named = new Set();
  const minGap = COVER_GAP * scale;
  const groupGap = GROUP_GAP * scale;
  let y = top;

  const across = ({ book, size }) => bookSize(book, scale).width * size;
  const tall = ({ book, size }) => bookSize(book, scale).height * size;
  const starts = (row, i) => i > 0 && row[i].label !== row[i - 1].label;
  // Books and the space between groups, without the even gaps that fill out the shelf.
  const solid = (row) => row.reduce((sum, item, i) => sum + across(item) + (starts(row, i) ? groupGap : 0), 0);

  const stand = (row, rise) => {
    const gap = row.length > 1 ? (width - solid(row)) / (row.length - 1) : 0;
    const labels = [];
    let x = 0;
    y += rise;
    row.forEach((item, i) => {
      const { book, label, count, size } = item;
      if (starts(row, i)) x += groupGap;
      if (label && (i === 0 || starts(row, i))) {
        labels.push({ text: label, count, again: named.has(label), x });
        named.add(label);
      }
      const w = across(item);
      spots.set(bookKey(book), { x: x + w / 2, y, size });
      x += w + gap;
    });
    labels.forEach((l, i) => {
      l.width = (labels[i + 1]?.x ?? width) - l.x - LABEL_GAP;
    });
    boards.push({ y, labels });
    y += BOARD;
  };

  if (lead) {
    const row = run.splice(0, groups[0].books.length);
    const room = width - LEAD_GAP * (row.length - 1);
    const size = Math.min(LEAD_SIZE / scale, room / solid(row));
    for (const item of row) item.size = size;
    while (run.length && solid([...row, run[0]]) + minGap * row.length <= width) row.push(run.shift());
    stand(row, Math.max(...row.map(tall)) + HEADROOM);
  }

  // Every shelf below is the same height, whatever stands on it.
  const rise = Math.max(0, ...run.map(tall)) + HEADROOM;
  const widthOf = (i, j) => solid(run.slice(i, j)) + minGap * (j - i - 1);
  for (const [i, j] of balance(run.length, widthOf, width)) stand(run.slice(i, j), rise);

  return { spots, boards, height: y };
}
