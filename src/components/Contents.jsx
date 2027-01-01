import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import './Contents.css';

const READING_LINE = 0.2; // how far down the window you're taken to be reading

/** The section being read: the last whose top has passed the reading line. None above the first. */
function currentOf(items) {
  const page = document.documentElement;
  const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2;
  if (atEnd) return items.at(-1)?.id;
  const passed = items.filter(({ id }) => {
    const top = document.getElementById(id)?.getBoundingClientRect().top;
    return top <= window.innerHeight * READING_LINE;
  });
  return passed.at(-1)?.id;
}

/**
 * The headings of a page. Beside it on a wide screen, as a few short lines that open into names,
 * and on a smaller one as a button that says where you are and opens the same list.
 * `sub` marks a heading that belongs to the one before it.
 */
export default function Contents({ items }) {
  const [current, setCurrent] = useState();
  const chosen = useRef(null);
  const menu = useRef(null);
  const { hash } = useLocation();

  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      setCurrent(chosen.current ?? currentOf(items));
    };
    const wake = () => {
      frame ||= requestAnimationFrame(look);
    };
    // A section near the end can't reach the line, so what you chose stands until you scroll yourself.
    const release = () => {
      chosen.current = null;
    };
    release();
    wake();
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);
    for (const type of ['wheel', 'touchmove', 'keydown']) window.addEventListener(type, release, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      for (const type of ['wheel', 'touchmove', 'keydown']) window.removeEventListener(type, release);
    };
  }, [items]);

  // After the effect above, which starts by forgetting what was chosen.
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (!target) return;
    chosen.current = target.id;
    target.scrollIntoView();
  }, [hash]);

  const go = (e, id) => {
    e.preventDefault();
    const target = document.getElementById(id);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    menu.current?.hidePopover?.();
    chosen.current = id;
    setCurrent(id);
    target?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    // From the keyboard, carry on from there. A click has no detail to count when a key made it.
    if (e.detail === 0) target?.focus({ preventScroll: true });
  };

  const links = items.map(({ id, label, sub }) => (
    <a key={id} className={sub ? 'is-sub' : undefined} href={`#${id}`} aria-current={id === current ? 'true' : undefined} onClick={(e) => go(e, id)}>
      <span>{label}</span>
    </a>
  ));
  const here = items.find(({ id }) => id === current);

  return (
    <nav className="contents" aria-label="On this page">
      <div className="contents-rail">{links}</div>

      <button type="button" className={`contents-button${here ? ' is-shown' : ''}`} popoverTarget="contents-menu">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M2 4h12M2 8h8M2 12h10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        {here?.label ?? 'On this page'}
      </button>
      <div ref={menu} id="contents-menu" className="contents-menu" popover="auto">
        {links}
      </div>
    </nav>
  );
}
