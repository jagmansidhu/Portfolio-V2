import { useLayoutEffect, useRef, useState } from 'react';
import { stage } from '../lib/library';
import { bookKey, writtenLabel } from '../lib/shelving';
import './BookViewer.css';

const LEAVE = 160; // ms, as in BookViewer.css

function statusNote(book) {
  if (book.status === 'reading') return 'Reading now';
  if (book.status === 'want') return 'Up next';
  return book.year ? `Read in ${book.year}` : 'Read';
}

/** What there is to know about the book in your hand. The stage draws the book itself, in the space left for it. */
export default function BookViewer({ books, currentKey, onChange, onClose }) {
  const dialog = useRef(null);
  const space = useRef(null);
  const [leaving, setLeaving] = useState(false);
  const drawn = stage.works();

  const index = books.findIndex((b) => bookKey(b) === currentKey);
  const book = books[index];
  const sameAuthor = books.filter((b) => b.author === book.author && b !== book);

  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el.open) el.showModal();
    // The view itself, so arrow keys work at once. Safari outlines a button focused this way even after a tap.
    el.focus();

    const measure = () => {
      const box = space.current.getBoundingClientRect();
      stage.setHand({
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        // Every book is shown at one scale, so a pocket edition still looks like one.
        scale: Math.min((box.height * 0.8) / 270, (box.width * 0.62) / 175),
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(space.current);
    return () => observer.disconnect();
  }, []);

  const go = (step) => {
    if (!leaving) onChange(bookKey(books[(index + step + books.length) % books.length]), Math.sign(step));
  };

  // The book sets off at once. The words fade before the page takes over again.
  const close = () => {
    if (leaving) return;
    setLeaving(true);
    stage.hold(null);
    setTimeout(onClose, LEAVE);
  };

  return (
    <dialog
      ref={dialog}
      className={`viewer${leaving ? ' is-leaving' : ''}${drawn ? '' : ' is-flat'}`}
      aria-labelledby="viewer-title"
      tabIndex={-1}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1);
        if (e.key === 'ArrowLeft') go(-1);
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div ref={space} className="viewer-stage">
        {!drawn && <img src={book.cover} alt="" />}
      </div>

      <div className="viewer-info">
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
      </div>

      <button type="button" className="viewer-close" onClick={close}>
        Close
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="m3.5 3.5 9 9m0-9-9 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </dialog>
  );
}
