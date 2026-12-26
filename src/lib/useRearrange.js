import { useLayoutEffect, useRef } from 'react';
import { assignLanes, distance, flightFrames, flightTime, pose } from './flight';

const WAVE = 10; // ms between one book setting off and the next
const SMOOTH = 'cubic-bezier(0.5, 0, 0.1, 1)';

/**
 * Flies books and boards to their new places when `order` changes. A resize just moves them.
 * Started again part way, every book carries on from where it is in the air.
 * `spots` maps a book's key to where it stands, `boards` lists the height of each board.
 */
export function useRearrange(ref, { order, spots, boards, still }) {
  const last = useRef(null);
  const flights = useRef(new Map());

  useLayoutEffect(() => {
    const before = last.current;
    last.current = { order, spots, boards };
    if (!before || before.order === order || still) return;

    const root = ref.current;
    const top = root.getBoundingClientRect().top;
    const seen = (spot) => spot.y + top > -60 && spot.y + top < window.innerHeight + 420;
    const air = flights.current;
    const flying = [];

    for (const el of root.querySelectorAll('[data-spot]')) {
      const key = el.dataset.spot;
      const to = spots.get(key);
      const flight = air.get(key);
      const from = flight ? pose(flight.from, flight.to, flight.move.effect.getComputedTiming().progress ?? 0, flight.lane) : before.spots.get(key);
      flight?.move.cancel();
      flight?.fade.cancel();
      air.delete(key);
      if (!from || distance(from, to) < 1 || !(seen(from) || seen(to))) continue;

      const start = flight ? 0 : flying.length * WAVE;
      flying.push({ el, key, from, to, start, time: flightTime(from, to), w: to.w, h: to.h });
    }

    const lanes = flying.length ? assignLanes(flying) : [];
    flying.forEach(({ el, key, from, to, start, time }, i) => {
      const lane = lanes[i];
      const timing = { duration: time, delay: start, fill: 'backwards' };
      const move = el.animate(flightFrames(from, to, lane), timing);
      const fade = el.firstElementChild.animate({ opacity: [0.55, 0, 0, 0.55], offset: [0, 0.2, 0.75, 1] }, timing);
      const entry = { from, to, lane, move, fade };
      air.set(key, entry);
      root.classList.add('is-moving');
      move.onfinish = () => {
        if (air.get(key) === entry) air.delete(key);
        if (!air.size) root.classList.remove('is-moving');
      };
    });

    root.querySelectorAll('.shelf').forEach((el, n) => {
      const y = before.boards[n] ?? boards[n] + 120;
      if (y !== boards[n]) {
        el.animate({ transform: [`translateY(${y}px)`, `translateY(${boards[n]}px)`] }, { duration: 820, easing: SMOOTH });
      }
      for (const label of el.querySelectorAll('.shelf-front span')) {
        label.animate({ opacity: [0, 1] }, { duration: 320, delay: 420, fill: 'backwards' });
      }
    });
  }, [ref, order, spots, boards, still]);
}

/** The same for rows of a list: each `[data-row]` slides from where it was. */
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
