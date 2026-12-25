import { bookSize } from '../lib/shelving';
import './Book.css';

// Rough advance width per character, so a title can be set as large as its spine allows.
const ADVANCE = { narrow: 0.43, serif: 0.52, sans: 0.6 };

function spineType(title, face, height, depth) {
  const run = height * 0.64;
  const oneLine = Math.min(depth * 0.62, run / (title.length * ADVANCE[face]));
  // Two lines need slack for the longest word to wrap.
  const twoLines = Math.min(depth * 0.36, run / (title.length * 0.6 * ADVANCE[face]));
  return Math.min(Math.max(oneLine, twoLines), height * 0.2);
}

/** A solid book made of five faces. Its origin is the middle of the bottom edge. */
export default function Book({ book, scale = 1 }) {
  const { height, width, depth } = bookSize(book, scale);

  return (
    <span
      className={`book book-${book.face}`}
      style={{
        '--h': `${height}px`,
        '--w': `${width}px`,
        '--d': `${depth}px`,
        '--spine': book.spineColor,
        '--ink': book.textColor,
        '--type': `${spineType(book.title, book.face, height, depth)}px`,
        '--by': `${Math.min(depth * 0.4, 12 * scale)}px`,
      }}
    >
      <span className="book-face book-back" />
      <span className="book-face book-top" />
      <span className="book-face book-edge" />
      <span className="book-face book-spine">
        <span className="book-spine-title">{book.title}</span>
        <span className="book-spine-author">{book.author.split(' ').at(-1)}</span>
      </span>
      <span className="book-face book-front">
        <img
          key={book.cover}
          src={book.cover}
          alt=""
          draggable="false"
          // Open Library answers a missing cover with a 1px image.
          onLoad={(e) => e.currentTarget.classList.toggle('is-loaded', e.currentTarget.naturalWidth > 1)}
        />
        <span className="book-plain">
          <span>{book.title}</span>
          <span>{book.author}</span>
        </span>
      </span>
    </span>
  );
}
