import { memo } from 'react';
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

/** A solid book. Its origin is the middle of the bottom edge. */
function Book({ book, scale = 1 }) {
  const { height, width, depth } = bookSize(book, scale);
  // A photo of the real spine, or the cover's edge drawn out across it.
  const spine = book.spine ?? (book.plainSpine ? undefined : book.edge);

  return (
    <span
      className={`book book-${book.face}`}
      style={{
        '--h': `${height}px`,
        '--w': `${width}px`,
        '--d': `${depth}px`,
        '--spine': book.spineColor,
        '--ink': book.textColor,
        '--spine-ink': book.spineText,
        '--halo': book.spineText ? 'transparent' : book.spineColor,
        '--type': `${spineType(book.title, book.face, height, depth)}px`,
        '--by': `${Math.min(depth * 0.4, 12 * scale)}px`,
      }}
    >
      <span className="book-face book-top" />
      <span className="book-face book-edge" />
      <span className="book-face book-spine" style={{ backgroundImage: spine && `url(${spine})` }}>
        {!book.spine && (
          <>
            <span className="book-spine-title">{book.title}</span>
            <span className="book-spine-author">{book.author.split(' ').at(-1)}</span>
          </>
        )}
      </span>
      <span className="book-face book-front" style={{ backgroundImage: book.blur && `url(${book.blur})` }}>
        <img
          key={book.cover}
          src={book.cover}
          alt=""
          draggable="false"
          // A cover already fetched shows at once instead of fading in again.
          ref={(img) => {
            if (img?.complete && img.naturalWidth) img.classList.add('is-loaded');
          }}
          onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
        />
      </span>
    </span>
  );
}

// Dozens stand on the shelves, and none changes when another is opened.
export default memo(Book);
