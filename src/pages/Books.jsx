import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import BookViewer from '../components/BookViewer';
import Contents from '../components/Contents';
import SiteHeader from '../components/SiteHeader';
import { books, stage } from '../lib/library';
import { BOARD, bookKey, bookSize, groupBooks, groupId, shelve, writtenLabel } from '../lib/shelving';
import { useReducedMotion } from '../lib/useReducedMotion';
import { useReorder } from '../lib/useReorder';
import { useSize } from '../lib/useSize';
import './Books.css';

const ORDERS = [
  ['read', 'Year read'],
  ['length', 'Length'],
  ['written', 'Year written'],
];
const VIEWS = [
  ['list', 'List'],
  ['covers', 'Covers'],
];
const HEAD_GAP = 20;

const count = (status) => books.filter((b) => b.status === status).length;
const known = (options, value) => (options.some(([id]) => id === value) ? value : options[0][0]);

export default function Books({ theme, onToggleTheme }) {
  // The address holds what you're looking at, so any book can be linked to and Back puts it away.
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const order = known(ORDERS, params.get('by'));
  // Without 3D graphics there are no shelves to show, but the list has everything.
  const [flat] = useState(() => !stage.works());
  const view = flat ? 'list' : known(VIEWS, params.get('view'));
  const openKey = books.some((b) => bookKey(b) === params.get('book')) ? params.get('book') : null;

  const room = useRef(null);
  const head = useRef(null);
  const { height: headHeight } = useSize(head);
  const groups = useMemo(() => groupBooks(books, order), [order]);
  const sections = useMemo(() => groups.map(({ label }) => ({ id: groupId(label), label })), [groups]);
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

  // Focus goes back to the book you had open.
  const lastOpen = useRef(null);
  useEffect(() => {
    if (!openKey && lastOpen.current) {
      const el = room.current?.querySelector(`button[value="${lastOpen.current}"]`);
      el?.focus({ preventScroll: true });
    }
    lastOpen.current = openKey;
  }, [openKey]);

  const page = useRef(null);
  useLayoutEffect(() => stage.mount(page.current), []);

  // Which way you paged, so the next book comes in from that side.
  const way = useRef(0);
  useLayoutEffect(() => {
    stage.hold(openKey, way.current);
    way.current = 0;
  }, [openKey]);

  return (
    <div ref={page} className="library">
      <SiteHeader theme={theme} onToggleTheme={onToggleTheme} />
      {/* Remade with the view, whose headings are other elements. */}
      <Contents key={view} items={sections} />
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
            {!flat && <Choice name="view" legend="Show" options={VIEWS} value={view} onChange={choose} />}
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
              onOpen={open}
            />
          )}
        </div>
      </main>

      {openKey && (
        <BookViewer
          books={sequence}
          currentKey={openKey}
          onChange={(key, step) => {
            way.current = step;
            show('book', key, { replace: true, state });
          }}
          onClose={close}
        />
      )}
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

/** The shelves are drawn by the stage. What stands here is what you can click, reach by keyboard or hear read out. */
function Shelves({ groups, frontRow, headHeight, onOpen }) {
  const ref = useRef(null);
  const { width } = useSize(ref);
  const small = width < 640;
  const scale = small ? 0.62 : 1;

  const { spots, boards, height } = useMemo(() => {
    const plan = shelve(groups, { width, scale, top: headHeight + HEAD_GAP, lead: frontRow });
    groups
      .flatMap((g) => g.books)
      .forEach((book, i) => {
        const spot = plan.spots.get(bookKey(book));
        const size = bookSize(book, scale);
        // The cover stands at the edge of the board, in line with its label. `turn` is its place in the queue to fly.
        Object.assign(spot, { w: size.width, h: size.height, z: (-size.depth / 2) * spot.size - 2, turn: i });
      });
    return plan;
  }, [groups, width, scale, frontRow, headHeight]);

  useLayoutEffect(() => {
    if (width > 0 && headHeight > 0) {
      stage.setShelves({ el: ref.current, order: groups, spots, boards, width, scale, counts: !small });
    }
  }, [groups, spots, boards, width, headHeight, scale, small]);

  // Where each shelf begins: under the board above, so the directory can bring all of it to the top of the window.
  const starts = new Map(boards.map(({ y }, i) => [y, i ? boards[i - 1].y + BOARD : headHeight + HEAD_GAP]));

  return (
    <div ref={ref} className="shelves" style={{ height, marginTop: -headHeight }}>
      {width > 0 && (
        <ul>
          {groups
            .flatMap((g) => g.books.map((book, i) => ({ book, id: i === 0 ? groupId(g.label) : undefined })))
            .map(({ book, id }) => {
              const key = bookKey(book);
              const { x, y, w, h, size } = spots.get(key);
              return (
                <li key={key}>
                  <button
                    type="button"
                    id={id}
                    value={key}
                    aria-label={`${book.title} by ${book.author}`}
                    style={{ left: x - (w * size) / 2, top: y - h * size, width: w * size, height: h * size, scrollMarginTop: id && y - h * size - starts.get(y) }}
                    onClick={() => onOpen(key)}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && stage.point(key, true)}
                    onPointerLeave={() => stage.point(key, false)}
                  />
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}

function BookList({ groups, openKey, onOpen }) {
  const [pointed, setPointed] = useState(() => bookKey(groups[0].books[0]));
  const shown = openKey ?? pointed;
  const rows = useRef(null);

  const peek = useRef(null);
  useReorder(rows, groups, useReducedMotion());
  useLayoutEffect(() => stage.setPeek({ el: peek.current, key: shown }), [shown]);

  return (
    <div className="book-list">
      <div ref={rows}>
        <div className="book-list-head" aria-hidden="true">
          <span>Title</span>
          <span>Author</span>
          <span>Written</span>
        </div>
        {groups.map(({ label, books: list }) => (
          <section key={label} id={groupId(label)} tabIndex={-1} aria-label={label}>
            <h2 data-row={label}>{label}</h2>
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
      {/* The stage stands the book you're pointing at here. */}
      <div ref={peek} className="book-peek" onClick={() => onOpen(shown)} />
    </div>
  );
}
