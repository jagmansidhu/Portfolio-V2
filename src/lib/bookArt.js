import { bookSize } from './shelving';

const TALL = 640; // px, enough for a spine in the hand on a sharp screen
const FAMILY = {
  narrow: '"Barlow Condensed", "Arial Narrow", sans-serif',
  serif: '"Cormorant Garamond", Georgia, serif',
  sans: 'Geist, system-ui, sans-serif',
};

export const loadImage = async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};

/** Spines are painted once, so their typefaces have to be there first. */
export const loadFaces = () =>
  Promise.allSettled(Object.values(FAMILY).map((family) => document.fonts.load(`600 40px ${family}`)));

/** Splits a title into the two lines closest to the same length. */
function halve(title) {
  // After a space, or a hyphen inside a long word.
  const breaks = [...title.matchAll(/ |(?<=\w)-(?=\w)/g)].map((m) => m.index + 1);
  const splits = breaks.map((at) => [title.slice(0, at).trimEnd(), title.slice(at)]);
  return splits.sort((a, b) => Math.abs(a[0].length - a[1].length) - Math.abs(b[0].length - b[1].length))[0];
}

/** The spine: the cover's outer edge drawn out across it, with the title set down its length. */
export async function paintSpine(book) {
  const { height, depth } = bookSize(book);
  const k = TALL / height;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(depth * k);
  canvas.height = TALL;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = book.spineColor;
  ctx.fillRect(0, 0, canvas.width, TALL);

  const art = book.spine ?? (book.plainSpine ? null : book.edge);
  if (art) ctx.drawImage(await loadImage(art), 0, 0, canvas.width, TALL);
  if (book.spine) return canvas;

  const family = FAMILY[book.face];
  const say = (text) => (book.face === 'narrow' ? text.toUpperCase() : text);
  const measure = (text) => {
    ctx.font = `600 100px ${family}`;
    return ctx.measureText(text).width / 100;
  };
  // Text runs down the spine, so its x is our y.
  ctx.translate(canvas.width / 2, 0);
  ctx.rotate(Math.PI / 2);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = book.spineText ?? book.textColor;
  // The book's own colour behind the letters keeps them clear of the art.
  ctx.shadowColor = book.spineText ? 'transparent' : book.spineColor;

  const write = (text, x, y, size, align) => {
    ctx.font = `600 ${size}px ${family}`;
    ctx.textAlign = align;
    ctx.shadowBlur = size * 0.35;
    // Twice, so the halo is dense enough to do its job.
    ctx.fillText(text, x, y);
    ctx.fillText(text, x, y);
  };

  const run = TALL * 0.62;
  const title = say(book.title);
  const one = Math.min(canvas.width * 0.6, run / measure(title));
  const lines = title.includes(' ') ? halve(title) : null;
  const two = lines ? Math.min(canvas.width * 0.36, run / Math.max(...lines.map(measure))) : 0;
  const size = Math.min(Math.max(one, two), TALL * 0.2);
  const edge = TALL * 0.06;
  if (two > one) {
    write(lines[0], edge, -size * 0.49, size, 'left');
    write(lines[1], edge, size * 0.49, size, 'left');
  } else write(title, edge, 0, size, 'left');

  const author = say(book.author.split(' ').at(-1));
  write(author, TALL - edge, 0, Math.min(canvas.width * 0.4, 12 * k, (TALL * 0.26) / measure(author)), 'right');
  return canvas;
}

/** The words on the front of one shelf, on nothing, at the screen's own sharpness. */
export function paintLabels(labels, { width, height, inset, dpr, text, soft, counts }) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.textBaseline = 'middle';
  const write = (words, x, color, weight, room) => {
    ctx.font = `${weight} 13px ${FAMILY.sans}`;
    ctx.fillStyle = color;
    const wide = ctx.measureText(words).width;
    if (wide <= room) ctx.fillText(words, x, height / 2 + 0.5);
    return wide;
  };
  for (const { text: name, count, again, x, width: room } of labels) {
    const wide = write(name, x + inset, again ? soft : text, again ? 400 : 500, Infinity);
    if (counts && !again) write(count === 1 ? '1 book' : `${count} books`, x + inset + wide + 8, soft, 400, room - wide - 8);
  }
  return canvas;
}
