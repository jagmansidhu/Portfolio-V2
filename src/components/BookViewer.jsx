import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useMotionTemplate, useMotionValue } from 'framer-motion';
import Book from './Book';
import { bookKey, bookSize, writtenLabel } from '../lib/shelving';
import { useReducedMotion } from '../lib/useReducedMotion';
import { useSize } from '../lib/useSize';
import './BookViewer.css';

const MotionDiv = motion.div;
const REST = { x: -5, y: 32 }; // degrees: cover facing us, spine still in view
const EASE = [0.3, 0, 0.1, 1];

function statusNote(book) {
  if (book.status === 'reading') return 'Reading now';
  if (book.status === 'want') return 'Up next';
  return book.year ? `Read in ${book.year}` : 'Read';
}

/** One book in the hand. It flies from its place on the page, and goes back when closed. */
export default function BookViewer({ books, currentKey, findBook, onChange, onClose }) {
  const reduce = useReducedMotion();
  const dialog = useRef(null);
  const stage = useRef(null);
  const { width, height } = useSize(stage);
  const [leaving, setLeaving] = useState(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const size = useMotionValue(1);
  const rx = useMotionValue(REST.x);
  const ry = useMotionValue(REST.y);
  const transform = useMotionTemplate`translate3d(${x}px, ${y}px, 0) scale(${size}) rotateX(${rx}deg) rotateY(${ry}deg)`;

  const index = books.findIndex((b) => bookKey(b) === currentKey);
  const book = books[index];
  // Every book is shown at one scale, so a pocket edition still looks like one.
  const scale = Math.min((height * 0.8) / 270, (width * 0.62) / 175) || 1;
  const { height: bookHeight } = bookSize(book, scale);
  const sameAuthor = books.filter((b) => b.author === book.author && b !== book);

  const place = (onPage) => {
    const from = onPage?.getBoundingClientRect();
    if (!from?.height) return null;
    const box = stage.current.getBoundingClientRect();
    return {
      x: from.left + from.width / 2 - (box.left + box.width / 2),
      y: from.top + from.height / 2 - (box.top + box.height / 2),
      size: Math.max(from.height / bookHeight, 0.05),
    };
  };

  // Measured from the face you can see, not the zero-size button around it.
  const face = (key) => {
    const el = findBook(key);
    return el?.querySelector('.book-front') ?? el;
  };

  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el.open) el.showModal();
    el.querySelector('.viewer-actions button:last-child').focus();
  }, []);

  // Wait for the stage to be measured, then take off once.
  const flown = useRef(false);
  useLayoutEffect(() => {
    if (!height || flown.current) return;
    flown.current = true;
    if (reduce) return;
    const from = place(face(currentKey));
    if (!from) return;
    x.set(from.x);
    y.set(from.y);
    size.set(from.size);
    rx.set(0);
    ry.set(0);
    const trip = { duration: 0.75, ease: EASE };
    animate(x, 0, trip);
    animate(y, 0, trip);
    animate(size, 1, trip);
    animate(rx, REST.x, trip);
    animate(ry, REST.y, { ...trip, duration: 0.95 });
  });

  const close = async () => {
    if (leaving) return;
    setLeaving(true);
    const el = findBook(currentKey);
    if (!reduce && el) {
      const target = face(currentKey);
      const box = target.getBoundingClientRect();
      if (box.top < 0 || box.bottom > window.innerHeight) {
        window.scrollBy({ top: box.top + box.height / 2 - window.innerHeight / 2, behavior: 'instant' });
      }
      const to = place(target);
      if (to) {
        const trip = { duration: 0.6, ease: EASE };
        await Promise.all([
          animate(ry, 0, { ...trip, duration: 0.45 }),
          animate(rx, 0, trip),
          animate(x, to.x, trip),
          animate(y, to.y, trip),
          animate(size, to.size, trip),
        ]);
      }
    }
    onClose();
  };

  const go = (step) => {
    if (leaving) return;
    onChange(bookKey(books[(index + step + books.length) % books.length]));
    // The next book takes this one's place with a slight turn from the side it came from.
    const settle = { duration: reduce ? 0 : 0.35, ease: [0.16, 1, 0.3, 1] };
    ry.set(REST.y + (step > 0 ? 12 : -12));
    animate(ry, REST.y, settle);
  };

  useEffect(() => {
    const neighbours = [1, -1].map((s) => books[(index + s + books.length) % books.length]);
    for (const b of neighbours) new Image().src = b.cover;
  }, [books, index]);

  const fade = { duration: reduce ? 0 : 0.35 };

  return (
    <dialog
      ref={dialog}
      className="viewer"
      aria-labelledby="viewer-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1);
        if (e.key === 'ArrowLeft') go(-1);
      }}
    >
      <MotionDiv
        className="viewer-veil"
        initial={{ opacity: 0 }}
        animate={{ opacity: leaving ? 0 : 1 }}
        transition={fade}
        onClick={close}
      />
      <div ref={stage} className="viewer-stage">
        <MotionDiv
          className="viewer-book"
          style={{ transform }}
        >
          <span className="viewer-centre" style={{ transform: `translateY(${bookHeight / 2}px)` }}>
            <Book key={currentKey} book={book} scale={scale} />
          </span>
        </MotionDiv>
      </div>

      <MotionDiv
        className="viewer-info"
        initial={{ opacity: 0 }}
        animate={{ opacity: leaving ? 0 : 1 }}
        transition={{ ...fade, delay: leaving || reduce ? 0 : 0.35 }}
      >
        <div aria-live="polite">
          <h2 id="viewer-title">{book.title}</h2>
          <p>{book.author}</p>
          <dl>
            <div>
              <dt>Written</dt>
              <dd>{writtenLabel(book.published)}</dd>
            </div>
            <div>
              <dt>Length</dt>
              <dd>{book.pages} pages</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{statusNote(book)}</dd>
            </div>
            {sameAuthor.length > 0 && (
              <div>
                <dt>Also here</dt>
                <dd>
                  {sameAuthor.map((b) => (
                    <button key={bookKey(b)} type="button" className="viewer-link" onClick={() => go(books.indexOf(b) - index)}>
                      {b.title}
                    </button>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="viewer-actions">
          <button type="button" onClick={() => go(-1)}>
            Previous
          </button>
          <button type="button" onClick={() => go(1)}>
            Next
          </button>
        </div>
      </MotionDiv>

      <button type="button" className="viewer-close" onClick={close}>
        Close
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="m3.5 3.5 9 9m0-9-9 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </dialog>
  );
}
