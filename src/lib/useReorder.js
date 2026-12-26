import { useLayoutEffect, useRef } from 'react';

const SMOOTH = 'cubic-bezier(0.5, 0, 0.1, 1)';

/** Slides the rows of a list to their new places when `order` changes: each `[data-row]` slides from where it was. */
export function useReorder(ref, order, still) {
  const last = useRef(null);

  useLayoutEffect(() => {
    const rows = [...ref.current.querySelectorAll('[data-row]')];
    const tops = new Map(rows.map((el) => [el.dataset.row, el.offsetTop]));
    const before = last.current;
    last.current = { order, tops };
    if (!before || before.order === order || still) return;

    const top = ref.current.getBoundingClientRect().top;
    const seen = (y) => y + top > -80 && y + top < window.innerHeight + 80;
    rows.forEach((el, i) => {
      const now = tops.get(el.dataset.row);
      const then = before.tops.get(el.dataset.row);
      if (then === undefined) {
        el.animate({ opacity: [0, 1] }, { duration: 300, delay: 260, fill: 'backwards' });
      } else if (then !== now && (seen(then) || seen(now))) {
        el.animate(
          { transform: [`translateY(${then - now}px)`, 'none'] },
          { duration: 520, delay: Math.min(i, 20) * 6, easing: SMOOTH, fill: 'backwards' }
        );
      }
    });
  }, [ref, order, still]);
}
