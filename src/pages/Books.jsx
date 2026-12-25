import { useMemo, useRef, useState } from 'react';
import Book from '../components/Book';
import BookViewer from '../components/BookViewer';
import SiteHeader from '../components/SiteHeader';
import { BOARD, bookKey, bookSize, groupBooks, shelve, writtenLabel } from '../lib/shelving';
import { useSize } from '../lib/useSize';
import content from '../../content/portfolio-content.json';
import './Books.css';

const { books } = content;

const ORDERS = [
  ['read', 'Year read'],
  ['length', 'Length'],
  ['written', 'Year written'],
  ['colour', 'Colour'],
];
const VIEWS = [
  ['covers', 'Covers'],
  ['list', 'List'],
];

const count = (status) => books.filter((b) => b.status === status).length;
const tallest = Math.max(...books.map((b) => bookSize(b).height));

export default function Books({ theme, onToggleTheme }) {
  const [order, setOrder] = useState('read');
  const [view, setView] = useState('covers');
  const [openKey, setOpenKey] = useState(null);
  const room = useRef(null);
  const groups = useMemo(() => groupBooks(books, order), [order]);
  const sequence = useMemo(() => groups.flatMap((g) => g.books), [groups]);

  // The element a book flies out of and returns to.
  const findBook = (key) => room.current?.querySelector(`[data-book="${CSS.escape(key)}"]`);

  return (
    <div className="library">
      <SiteHeader theme={theme} onToggleTheme={onToggleTheme} />
      <main>
        <div className="library-head">
          <div>
            <h1>Library</h1>
            <p>
              {count('read')} books read, {count('reading')} on the go, {count('want')} up next.
            </p>
          </div>
          <div className="library-controls">
            <Choice name="order" legend="Arrange by" options={ORDERS} value={order} onChange={setOrder} />
            <Choice name="view" legend="Show" options={VIEWS} value={view} onChange={setView} />
          </div>
        </div>

        <div ref={room} className="library-room">
          {view === 'list' ? (
            <BookList groups={groups} onOpen={setOpenKey} />
          ) : (
            <Shelves groups={groups} openKey={openKey} onOpen={setOpenKey} />
          )}
        </div>
      </main>

      {openKey && (
        <BookViewer
          books={sequence}
          currentKey={openKey}
          findBook={findBook}
          onChange={setOpenKey}
          onClose={() => setOpenKey(null)}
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
          <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Shelves({ groups, openKey, onOpen }) {
  const ref = useRef(null);
  const { width } = useSize(ref);
  const scale = width < 640 ? 0.86 : 1;
  const [arrangement, setArrangement] = useState({ groups, moves: 0 });

  // Books lift off the shelf only when they are re-arranged, not when the window resizes.
  if (arrangement.groups !== groups) {
    setArrangement({ groups, moves: arrangement.moves + 1 });
  }

  const { spots, labels, shelves } = useMemo(
    () => shelve(groups, { width, scale }),
    [groups, width, scale]
  );
  const rise = tallest * scale + 34;
  const pitch = rise + BOARD;
  const height = shelves * pitch;
  const lift = ['is-arriving', 'is-lifting-a', 'is-lifting-b'][
    arrangement.moves && 1 + (arrangement.moves % 2)
  ];

  return (
    <div ref={ref} className="shelves" style={{ height, perspective: Math.max(1700, height * 1.7) }}>
      {width > 0 && (
        <>
          {Array.from({ length: shelves }, (_, i) => (
            <div key={i} className="shelf" style={{ top: i * pitch + rise, height: BOARD }} aria-hidden="true">
              <div className="shelf-top" />
              <div className="shelf-front">
                {labels
                  .filter((l) => l.shelf === i)
                  .map((l) => (
                    <span key={l.text} style={{ left: l.x }}>
                      {l.text}
                    </span>
                  ))}
              </div>
            </div>
          ))}
          <ul className="shelf-books">
            {groups
              .flatMap((g) => g.books)
              .map((book, i) => {
                const key = bookKey(book);
                const { x, shelf } = spots.get(key);
                // Set back so the cover stands just behind the edge of the board.
                const z = -bookSize(book, scale).depth / 2 - 12;

                return (
                  <li
                    key={key}
                    className={openKey === key ? 'is-out' : undefined}
                    style={{
                      transform: `translate3d(${x}px, ${shelf * pitch + rise}px, ${z}px)`,
                      '--i': i,
                    }}
                  >
                    <button
                      type="button"
                      className={lift}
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

function BookList({ groups, onOpen }) {
  return (
    <div className="book-list">
      {groups.map(({ label, books: list }) => (
        <section key={label} aria-label={label || 'All books'}>
          {label && <h2>{label}</h2>}
          <ul>
            {list.map((book) => (
              <li key={bookKey(book)}>
                <button type="button" onClick={() => onOpen(bookKey(book))}>
                  <span className="book-list-title" data-book={bookKey(book)}>{book.title}</span>
                  <span className="book-list-author">{book.author}</span>
                  <span className="book-list-written">{writtenLabel(book.published)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
