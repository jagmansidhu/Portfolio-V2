import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useMotionTemplate, useMotionValue, useReducedMotion } from 'framer-motion';
import Book from './Book';
import { bookKey, bookSize, writtenLabel } from '../lib/shelving';
import { useSize } from '../lib/useSize';
import './BookViewer.css';

const MotionDiv = motion.div;
const REST = { x: -5, y: 32 }; // degrees: cover facing us, spine still in view
const EASE = [0.3, 0, 0.1, 1];

const plural = (n) => `${n} other book${n === 1 ? '' : 's'}`;

function lengthNote(book, books) {
  const shorter = books.filter((b) => b.pages < book.pages).length;
  if (shorter === books.length - 1) return 'The longest book here';
  if (shorter === 0) return 'The shortest book here';
  return `Longer than ${plural(shorter)} here`;
}

function statusNote(book) {
  if (book.status === 'reading') return 'Reading now';
  if (book.status === 'want') return 'Up next';
  return book.year ? `Read in ${book.year}` : 'Read';
}

/** One book in the hand. It flies from its place on the page, can be turned by dragging, and goes back when closed. */
export default function BookViewer({ books, currentKey, findBook, onChange, onClose }) {
  const reduce = useReducedMotion();
  const dialog = useRef(null);
  const stage = useRef(null);
  const drag = useRef(null);
  const busy = useRef(false);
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
  const longest = Math.max(...books.map((b) => b.pages));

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
        // Turn back by the shortest way round, however far it has been spun.
        const home = Math.round(ry.get() / 360) * 360;
        await Promise.all([
          animate(ry, home, { ...trip, duration: 0.45 }),
          animate(rx, 0, trip),
          animate(x, to.x, trip),
          animate(y, to.y, trip),
          animate(size, to.size, trip),
        ]);
      }
    }
    dialog.current?.close();
    onClose();
    // The shelf button is hidden until the viewer is gone.
    requestAnimationFrame(() => (el?.closest('button') ?? el)?.focus({ preventScroll: true }));
  };

  const go = async (step) => {
    if (busy.current || leaving) return;
    const next = bookKey(books[(index + step + books.length) % books.length]);
    if (reduce) {
      onChange(next);
      return;
    }
    // Turn until the book is edge-on, swap it there, and keep turning.
    busy.current = true;
    const turn = ((ry.get() % 360) + 360) % 360;
    ry.set(turn > 180 ? turn - 360 : turn);
    await animate(ry, step > 0 ? -90 : 90 + 180, { duration: 0.3, ease: [0.5, 0, 1, 0.6] });
    onChange(next);
    ry.set(step > 0 ? 200 : -140);
    animate(ry, REST.y, { type: 'spring', stiffness: 90, damping: 17 });
    animate(rx, REST.x, { duration: 0.4 });
    busy.current = false;
  };

  useEffect(() => {
    const neighbours = [1, -1].map((s) => books[(index + s + books.length) % books.length]);
    for (const b of neighbours) new Image().src = b.cover;
  }, [books, index]);

  const onPointerDown = (e) => {
    if (busy.current || leaving) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, rx: rx.get(), ry: ry.get() };
    ry.stop();
    rx.stop();
  };
  const onPointerMove = (e) => {
    const from = drag.current;
    if (!from) return;
    ry.set(from.ry + (e.clientX - from.x) * 0.5);
    rx.set(Math.max(-38, Math.min(20, from.rx - (e.clientY - from.y) * 0.3)));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    if (reduce) return;
    animate(ry, ry.get(), { type: 'inertia', velocity: ry.getVelocity(), power: 0.35, timeConstant: 260 });
    animate(rx, REST.x, { type: 'spring', stiffness: 60, damping: 14 });
  };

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
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span className="viewer-centre" style={{ transform: `translateY(${bookHeight / 2}px)` }}>
            <Book book={book} scale={scale} />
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
              <dd>
                {book.pages} pages. {lengthNote(book, books)}.
              </dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{statusNote(book)}</dd>
            </div>
          </dl>
        </div>

        {/* A pointer shortcut. The buttons below reach the same books. */}
        <div className="viewer-strip" aria-hidden="true">
          {books.map((b, i) => (
            <span
              key={bookKey(b)}
              className={i === index ? 'is-current' : undefined}
              onClick={() => i !== index && go(i - index)}
            >
              <i style={{ height: `${6 + (b.pages / longest) * 94}%`, background: b.spineColor }} />
            </span>
          ))}
        </div>

        <div className="viewer-actions">
          <button type="button" onClick={() => go(-1)}>
            Previous
          </button>
          <button type="button" onClick={() => go(1)}>
            Next
          </button>
          <button type="button" onClick={close}>
            Put it back
          </button>
        </div>
      </MotionDiv>
    </dialog>
  );
}
