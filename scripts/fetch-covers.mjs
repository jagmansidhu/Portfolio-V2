// Saves every book's cover to public/assets/covers and writes content/covers.json,
// so the library never waits on Open Library. Run `npm run covers` after changing content.books.
// Needs cwebp (`brew install webp`).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bookKey } from '../src/lib/shelving.js';

const OUT = 'public/assets/covers';
const { books } = JSON.parse(readFileSync('content/portfolio-content.json', 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'covers-'));
mkdirSync(OUT, { recursive: true });

/** Reads the size from a JPEG's frame header. */
function jpegSize(file) {
  for (let i = 2; i < file.length; ) {
    const marker = file[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return { height: file.readUInt16BE(i + 5), width: file.readUInt16BE(i + 7) };
    i += 2 + file.readUInt16BE(i + 2);
  }
  throw new Error('no size in this JPEG');
}

async function save(book) {
  const key = bookKey(book);
  const res = await fetch(book.cover);
  if (!res.ok) throw new Error(`${book.title}: ${res.status} from ${book.cover}`);
  const file = Buffer.from(await res.arrayBuffer());
  // Open Library answers a missing cover with a 1px GIF.
  if (file.readUInt16BE(0) !== 0xffd8) throw new Error(`${book.title}: no cover at ${book.cover}`);
  const { width, height } = jpegSize(file);
  const from = join(dir, `${key}.jpg`);
  writeFileSync(from, file);

  const webp = (to, ...options) => execFileSync('cwebp', ['-quiet', '-m', '6', ...options, from, '-o', to]);
  const inline = (name, ...options) => {
    const to = join(dir, `${key}-${name}.webp`);
    webp(to, ...options);
    return `data:image/webp;base64,${readFileSync(to).toString('base64')}`;
  };

  webp(join(OUT, `${key}.webp`), '-q', '78', '-resize', '0', String(Math.min(height, 500)));
  // The strip just inside the left edge, past any scanned border, becomes the spine.
  const strip = [Math.round(width * 0.01), 0, Math.max(2, Math.round(width * 0.025)), height].map(String);
  return [
    key,
    {
      cover: `/assets/covers/${key}.webp`,
      blur: inline('blur', '-q', '30', '-resize', '14', '21'),
      edge: inline('edge', '-q', '60', '-crop', ...strip, '-resize', '8', '240'),
    },
  ];
}

try {
  const saved = Object.fromEntries(await Promise.all(books.map(save)));
  writeFileSync('content/covers.json', `${JSON.stringify(saved, null, 1)}\n`);
  const extra = readdirSync(OUT).filter((name) => !saved[name.replace(/\.webp$/, '')]);
  console.log(`Saved ${books.length} covers`, extra.length ? `(no longer used: ${extra.join(', ')})` : '');
} finally {
  rmSync(dir, { recursive: true });
}
