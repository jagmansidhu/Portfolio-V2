import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Book from '../components/Book';
import SiteHeader from '../components/SiteHeader';
import { BOARD, bookKey, bookSize, groupBooks, shelve, writtenLabel } from '../lib/shelving';
import { toTransform } from '../lib/flight';
import { books, warmCovers } from '../lib/library';
import { useEye } from '../lib/useEye';
import { useRearrange, useReorder } from '../lib/useRearrange';
import { useReducedMotion } from '../lib/useReducedMotion';
import { useSize } from '../lib/useSize';
import { whenIdle } from '../lib/whenIdle';
import './Books.css';

const loadViewer = () => import('../components/BookViewer');
const BookViewer = lazy(loadViewer);

const ORDERS = [
  ['read', 'Year read'],
  ['length', 'Length'],
  ['written', 'Year written'],
];
const VIEWS = [
  ['covers', 'Covers'],
  ['list', 'List'],
];
const HEAD_GAP = 20;

const count = (status) => books.filter((b) => b.status === status).length;
const known = (options, value) => (options.some(([id]) => id === value) ? value : options[0][0]);

export default function Books({ theme, onToggleTheme }) {
  // Everything a click could need is fetched before the click.
  useEffect(
    () =>
      whenIdle(() => {
        loadViewer();
        warmCovers();
      }),
    []
  );

  // The address holds what you're looking at, so any book can be linked to and Back puts it away.
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const order = known(ORDERS, params.get('by'));
  const view = known(VIEWS, params.get('view'));
  const openKey = books.some((b) => bookKey(b) === params.get('book')) ? params.get('book') : null;

  const room = useRef(null);
  const head = useRef(null);
  const { height: headHeight } = useSize(head);
  const groups = useMemo(() => groupBooks(books, order), [order]);
  const sequence = useMemo(() => groups.flatMap((g) => g.books), [groups]);

  const show = (name, value, options) =>
    setParams((now) => {
      const next = new URLSearchParams(now);
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    }, options);
  const choose = (name, value, options) => show(name, value === options[0][0] ? null : value, { replace: true, preventScrollReset: true });
  const open = (key) => show('book', key, { state: { fromShelf: true } });
  const close = () => (state?.fromShelf ? navigate(-1) : show('book', null, { replace: true }));

  // The element a book flies out of and returns to.
  const findBook = useCallback((key) => {
    const el = room.current?.querySelector(`[data-book="${key}"]`);
    // The list hides its preview on small screens, so fall back to the row.
    return el?.getClientRects().length ? el : room.current?.querySelector(`button[value="${key}"]`);
  }, []);

  // Focus goes back to the book you had open. It stays hidden until the viewer is gone.
  const lastOpen = useRef(null);
  useEffect(() => {
    if (!openKey && lastOpen.current) {
      const el = room.current?.querySelector(`button[value="${lastOpen.current}"]`);
      el?.focus({ preventScroll: true });
    }
    lastOpen.current = openKey;
  }, [openKey]);

  return (
    <div className="library">
      <SiteHeader theme={theme} onToggleTheme={onToggleTheme} />
      <main className="library-main">
        <div ref={head} className="library-head">
          <div>
            <h1>Library</h1>
            <p>
              {count('read')} read, {count('reading')} reading now, {count('want')} up next.
            </p>
          </div>
          <div className="library-controls">
            <Choice name="by" legend="Arrange by" options={ORDERS} value={order} onChange={choose} />
            <Choice name="view" legend="Show" options={VIEWS} value={view} onChange={choose} />
          </div>
        </div>

        <div ref={room}>
          {view === 'list' ? (
            <BookList groups={groups} openKey={openKey} onOpen={open} />
          ) : (
            <Shelves
              groups={groups}
              frontRow={order === 'read'}
              headHeight={headHeight}
              openKey={openKey}
              onOpen={open}
            />
          )}
        </div>
      </main>

      <Suspense fallback={null}>
        {openKey && (
          <BookViewer
            books={sequence}
            currentKey={openKey}
            findBook={findBook}
            onChange={(key) => show('book', key, { replace: true, state })}
            onClose={close}
          />
        )}
      </Suspense>
    </div>
  );
}

function Choice({ name, legend, options, value, onChange }) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      {options.map(([id, label]) => (
        <label key={id}>
          <input type="radio" name={name} checked={value === id} onChange={() => onChange(name, id, options)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Shelves({ groups, frontRow, headHeight, openKey, onOpen }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { width } = useSize(ref);
  useEye(ref, reduce);
  const scale = width < 640 ? 0.62 : 1;
  const { spots, boards, heights, height } = useMemo(() => {
    const plan = shelve(groups, {
      width,
      scale,
      top: headHeight + HEAD_GAP,
      lead: frontRow,
    });
    for (const book of books) {
      const spot = plan.spots.get(bookKey(book));
      // The cover stands at the edge of the board, in line with its label.
      const { width: w, height: h, depth } = bookSize(book, scale);
      Object.assign(spot, { w, h, z: (-depth / 2) * spot.size - 2 });
    }
    return { ...plan, heights: plan.boards.map((b) => b.y) };
  }, [groups, width, scale, frontRow, headHeight]);
  useRearrange(ref, { order: groups, spots, boards: heights, still: reduce });

  return (
    <div ref={ref} className="shelves" style={{ height, marginTop: -headHeight }}>
      {width > 0 && headHeight > 0 && (
        <>
          {boards.map(({ y, labels }, i) => (
            <div key={i} className="shelf" style={{ transform: `translateY(${y}px)`, height: BOARD }} aria-hidden="true">
              <div className="shelf-wall" />
              <div className="shelf-top" />
              <div className="shelf-under" />
              <div className="shelf-front">
                {labels.map((l) => (
                  <span key={l.text} className={l.again ? 'is-again' : undefined} style={{ left: l.x, maxWidth: l.width }}>
                    {l.text}
                    {!l.again && <small>{l.count === 1 ? '1 book' : `${l.count} books`}</small>}
                  </span>
                ))}
              </div>
            </div>
          ))}
          <ul className="shelf-books">
            {groups
              .flatMap((g) => g.books)
              .map((book) => {
                const key = bookKey(book);
                const { width: w, height: h, depth } = bookSize(book, scale);

                return (
                  <li
                    key={key}
                    data-spot={key}
                    className={openKey === key ? 'is-out' : undefined}
                    style={{ transform: toTransform(spots.get(key)) }}
                  >
                    <span
                      className="shelf-shadow"
                      style={{ width: w, height: h, transform: `translate3d(-50%, 0, ${-depth / 2 - 10}px)` }}
                    />
                    <button
                      type="button"
                      value={key}
                      data-book={key}
                      aria-label={`${book.title} by ${book.author}`}
                      onClick={() => onOpen(key)}
                    >
                      <Book book={book} scale={scale} />
                    </button>
                  </li>
                );
              })}
          </ul>
        </>
      )}
    </div>
  );
}

function BookList({ groups, openKey, onOpen }) {
  const [pointed, setPointed] = useState(() => bookKey(groups[0].books[0]));
  const shown = openKey ?? pointed;
  const book = groups.flatMap((g) => g.books).find((b) => bookKey(b) === shown);
  const rows = useRef(null);

  useReorder(rows, groups, useReducedMotion());

  return (
    <div className="book-list">
      <div ref={rows}>
        <div className="book-list-head" aria-hidden="true">
          <span>Title</span>
          <span>Author</span>
          <span>Written</span>
        </div>
        {groups.map(({ label, books: list }) => (
          <section key={label} aria-label={label || 'All books'}>
            {label && <h2 data-row={label}>{label}</h2>}
            <ul>
              {list.map((b) => {
                const key = bookKey(b);
                return (
                  <li key={key} data-row={key}>
                    <button
                      type="button"
                      value={key}
                      className={key === shown ? 'is-shown' : undefined}
                      onClick={() => onOpen(key)}
                      onPointerEnter={() => setPointed(key)}
                      onFocus={() => setPointed(key)}
                    >
                      <span className="book-list-title">{b.title}</span>
                      <span className="book-list-author">{b.author}</span>
                      <span className="book-list-written">
                        <span className="visually-hidden">Written </span>
                        {writtenLabel(b.published)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <div className="book-peek" aria-hidden="true">
        <span key={shown} className={openKey ? 'is-out' : undefined} data-book={shown} onClick={() => onOpen(shown)}>
          <Book book={book} scale={1.4} />
        </span>
      </div>
    </div>
  );
}
