import { bookMesh } from './bookModel';
import { loadFaces, loadImage, paintLabels, paintSpine } from './bookArt';
import { readColor as color } from './color';
import { assignLanes, distance, flightTime, pose } from './flight';
import { EYE, createPainter, turnMatrix } from './gl';
import { BOARD, bookKey, bookSize } from './shelving';
import { snap, spring, step } from './spring';

const MARGIN = 220; // px drawn above and below the window, so a fast scroll never runs out
const DEEP = 150; // of a shelf
const OUT = 20; // how far boards reach past the books
const WAVE = 10; // ms between one book setting off and the next
const REST = 3; // degrees books lean back on the shelf
const HAND = { rx: -5, ry: 32, z: 260 };
const PEEK = { rx: -4, ry: 26, size: 1.4 };

const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

/**
 * The books, drawn as one 3D scene on a canvas that follows the window down the page.
 * The page says where things belong; this moves them there. It draws only while something is moving.
 */
export function createBookStage(books) {
  const canvas = document.createElement('canvas');
  canvas.className = 'library-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  const actors = new Map(
    books.map((book) => [
      bookKey(book),
      {
        book,
        ...bookSize(book),
        spot: null, // where it stands
        flight: null,
        hover: spring(0, 15),
        held: spring(0, 9.5), // 0 on the shelf, 1 in the hand
        turn: spring(0, 7.5), // the same, a little behind
        fade: spring(1, 26),
        nudge: spring(0, 11), // sideways, as one book takes over from another
      },
    ])
  );
  const veil = spring(0, 9);
  const room = spring(1, 14);
  const words = spring(1, 9);
  const eye = { x: spring(0, 7), y: spring(0, 7) };
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  let painter; // undefined until tried, null where there is no WebGL 2
  let host = null;
  let frame = 0;
  let last = 0;
  let now = 0;
  let shelves = null; // { el, order, boards, width, scale, left, top }
  let boards = []; // { y: spring, image }
  let peek = null; // { el, key }
  let hand = null; // { x, y, scale } in the window
  let heldKey = null;
  let paint = null;
  const waiting = [];

  /* Getting ready */

  const ready = () => {
    if (painter !== undefined) return painter;
    painter = createPainter(canvas);
    if (!painter) return null;
    for (const actor of actors.values()) {
      actor.mesh = painter.mesh(bookMesh(actor.book));
      actor.solid = color(actor.book.spineColor).slice(0, 3);
      const blank = document.createElement('canvas');
      blank.width = blank.height = 1;
      const ctx = blank.getContext('2d');
      ctx.fillStyle = actor.book.spineColor;
      ctx.fillRect(0, 0, 1, 1);
      actor.cover = painter.picture(blank);
      actor.spine = painter.picture(blank);
      actor.art = 0; // 1 a blur, 2 the cover itself
      actor.fit = [1, 1];
    }
    return painter;
  };

  // Pictures go to the graphics chip a couple a frame, so a crowd arriving at once can't stall a movement.
  const deliver = (actor, slot, source) => {
    waiting.push(() => {
      actor[slot] = painter.picture(source, { old: actor[slot] });
      if (slot !== 'cover') return;
      // Fill the front without stretching, trimming whatever is over.
      const over = source.width / source.height / (actor.width / actor.height);
      actor.fit = over > 1 ? [1 / over, 1] : [1, over];
    });
    wake();
  };

  let faces;
  const dress = (actor) => {
    if (actor.dressed) return;
    actor.dressed = true;
    const { book } = actor;
    if (book.blur) {
      loadImage(book.blur).then((img) => {
        if (actor.art < 1) {
          actor.art = 1;
          deliver(actor, 'cover', img);
        }
      }, () => {});
    }
    // A cover that won't load leaves the blur, or the book's own colour, in its place.
    loadImage(book.cover).then((img) => {
      actor.art = 2;
      deliver(actor, 'cover', img);
    }, () => {});
    faces ??= loadFaces();
    faces.then(() => paintSpine(book)).then((spine) => deliver(actor, 'spine', spine), () => {});
  };

  /** Loads the first `count` books before they're needed. */
  const warm = (count = Infinity) => {
    if (!ready()) return;
    [...actors.values()].slice(0, count).forEach(dress);
    wake();
  };

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    painter = null;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    painter = undefined;
    waiting.length = 0;
    for (const actor of actors.values()) actor.dressed = false;
    boards.forEach((b) => (b.image = null));
    warm();
  });

  /* Where a book is right now */

  const spotOf = (actor) => {
    if (peek) {
      const box = peek.box;
      return { x: box.x, y: box.y, z: 0, size: PEEK.size, rx: PEEK.rx, ry: PEEK.ry, own: 1 };
    }
    const { flight, spot } = actor;
    if (!spot || !shelves) return null;
    const at = flight ? pose(flight.from, flight.to, Math.max(0, (now - flight.start) / flight.time), flight.lane) : spot;
    return {
      x: at.x + shelves.left,
      y: at.y + shelves.top,
      z: at.z,
      size: at.size * shelves.scale,
      rx: (at.rx ?? 0) + REST,
      ry: at.ry ?? 0,
      rz: at.rz ?? 0,
      own: 0,
    };
  };

  /** `own` is how far it has left the shelves' point of view for one of its own. */
  const poseOf = (actor, scrollY) => {
    const base = spotOf(actor);
    if (!base) return null;
    const h = actor.held.value;
    const v = actor.hover.value * (1 - h);
    const at = {
      ...base,
      rz: base.rz ?? 0,
      x: base.x + actor.nudge.value,
      y: base.y - 4 * v,
      z: base.z + (peek ? 10 : 62) * v,
      rx: base.rx * (1 - v * (peek ? 0 : 1)),
      ry: base.ry + (peek ? 6 : 20) * v,
    };
    if (h <= 0 || !hand) return at;
    const t = actor.turn.value;
    const size = hand.scale * ((EYE - HAND.z) / EYE); // no larger for being nearer
    return {
      x: mix(base.x, hand.x, h) + actor.nudge.value,
      y: mix(at.y, hand.y + scrollY + (actor.height * size) / 2, h),
      // Forward first, to be clear of its neighbours before it goes anywhere.
      z: mix(at.z, HAND.z, Math.min(1, h ** 0.55)),
      size: mix(at.size, size, h),
      rx: mix(at.rx, HAND.rx, t),
      ry: mix(at.ry, HAND.ry, t),
      rz: at.rz * (1 - h),
      own: mix(at.own, 1, ease(Math.min(1, h))),
    };
  };

  /* Drawing */

  const draw = () => {
    const wide = document.documentElement.clientWidth;
    const page = host.offsetHeight;
    const high = Math.min(page, window.innerHeight + MARGIN * 2);
    const scrollY = window.scrollY;
    const top = Math.round(Math.max(0, Math.min(page - high, scrollY - MARGIN)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(wide * dpr) || canvas.height !== Math.round(high * dpr)) {
      canvas.width = Math.round(wide * dpr);
      canvas.height = Math.round(high * dpr);
      canvas.style.width = `${wide}px`;
      canvas.style.height = `${high}px`;
    }
    canvas.style.transform = `translateY(${top}px)`;

    if (peek) {
      const box = peek.el.getBoundingClientRect();
      peek.box = { x: box.left + box.width / 2, y: box.bottom + scrollY - 24 };
      peek.shown = box.width > 0;
    }

    // Level with the middle of the window, so shelves show their tops below it and undersides above.
    const middle = shelves ? shelves.left + shelves.width / 2 : wide / 2;
    const reach = shelves ? shelves.width * 0.6 : 0;
    const sceneEye = [middle + eye.x.value * reach, scrollY + window.innerHeight * (0.5 + eye.y.value * 0.5) - top];
    painter.begin({ width: wide, height: high, distance: EYE, eye: sceneEye });

    const seen = [];
    for (const actor of actors.values()) {
      const visible = peek ? actor === actors.get(peek.key) && peek.shown : true;
      const lifted = actor.held.value > 0.001;
      if (!visible && !lifted) continue;
      const at = poseOf(actor, scrollY);
      if (!at || actor.fade.value < 0.02) continue;
      const y = at.y - top;
      if (!lifted && (y < -80 || y - actor.height * at.size > high + 80)) continue;
      seen.push({ actor, at: { ...at, y }, lifted });
    }

    const drawBook = ({ actor, at }) => {
      const own = at.own;
      const alone = [at.x, at.y - (actor.height * at.size) / 2];
      painter.book({
        mesh: actor.mesh,
        cover: actor.cover,
        fit: actor.fit,
        spine: actor.spine,
        color: actor.solid,
        leaves: actor.depth / 1.7,
        turn: turnMatrix(at.rx, at.ry, at.rz),
        at: [at.x, at.y, at.z],
        size: at.size,
        shown: actor.fade.value,
        page: paint.page.slice(0, 3),
        eye: [mix(sceneEye[0], alone[0], own), mix(sceneEye[1], alone[1], own)],
      });
    };

    if (veil.value < 0.998) {
      if (shelves && !peek && room.value > 0.004) drawRoom(top, high, seen);
      painter.depth('solid');
      seen.filter((s) => !s.lifted).forEach(drawBook);
    }
    if (veil.value > 0.002) {
      painter.depth('none');
      painter.flat({ kind: 0, screen: true, a: [...paint.page.slice(0, 3), veil.value] });
    }
    painter.depth('solid');
    seen.filter((s) => s.lifted).forEach(drawBook);
  };

  const drawRoom = (top, high, seen) => {
    const { left, width } = shelves;
    const [x, across] = [left - OUT, [width + OUT * 2, 0, 0]];
    const inView = boards.map((b) => ({ ...b, at: b.y.value + shelves.top - top })).filter((b) => b.at > -360 && b.at < high + 60);

    painter.depth('none');
    for (const b of inView) {
      if (b.last) continue;
      painter.flat({ kind: 3, from: [x, b.at + BOARD, -DEEP], across, down: [0, 300, 0], a: paint.light, b: paint.wall });
    }
    for (const { actor, at, lifted } of seen) {
      if (lifted) continue;
      // Softer and fainter the further a book is from the wall.
      const away = Math.max(0, at.z + (actor.depth * at.size) / 2);
      const soft = 13 + away * 0.05;
      const pad = soft * 2.6;
      const [w, h] = [actor.width * at.size, actor.height * at.size];
      const strength = paint.bookShade[3] * (0.75 / (1 + away / 70)) * actor.fade.value;
      if (strength < 0.01) continue;
      painter.flat({
        kind: 4,
        from: [at.x - w / 2 - pad, at.y - h - pad + 5, Math.min(-actor.depth * at.size, at.z) - 8],
        across: [w + pad * 2, 0, 0],
        down: [0, h + pad * 2, 0],
        a: [...paint.bookShade.slice(0, 3), strength],
        box: [pad, pad, w + pad * 2, h + pad * 2],
        soft,
      });
    }

    painter.depth('solid');
    for (const b of inView) {
      painter.flat({ kind: 2, from: [x, b.at, 0], across, down: [0, 0, -DEEP], a: paint.boardTop, b: paint.boardShade });
      painter.flat({ kind: 2, from: [x, b.at + BOARD, 0], across, down: [0, 0, -DEEP], a: paint.boardUnder, b: paint.boardShade });
      painter.flat({ kind: 0, from: [x, b.at, 0], across, down: [0, BOARD, 0], a: paint.board });
    }
    painter.depth('test');
    for (const b of inView) {
      painter.flat({ kind: 0, from: [x, b.at + BOARD - 1, 0.1], across, down: [0, 1, 0], a: paint.boardEdge });
      if (b.image) painter.flat({ kind: 1, from: [x, b.at, 0.1], across, down: [0, BOARD, 0], a: [0, 0, 0, words.value], image: b.image });
    }
    // Where a book meets the board.
    for (const { actor, at, lifted } of seen) {
      if (lifted || actor.flight) continue;
      const [w, d] = [actor.width * at.size, actor.depth * at.size];
      const strength = paint.bookShade[3] * 0.8 * Math.max(0, 1 - actor.hover.value);
      painter.flat({
        kind: 4,
        from: [at.x - w / 2 - 20, at.y - 0.3, 0],
        across: [w + 40, 0, 0],
        down: [0, 0, -(d + 30)],
        a: [...paint.bookShade.slice(0, 3), strength],
        box: [20, 8, w + 40, d + 30],
        soft: 7,
      });
    }
  };

  /* Time */

  const springsOf = (a) => [a.hover, a.held, a.turn, a.fade, a.nudge];

  const tick = (time) => {
    frame = 0;
    if (!host || !painter) return;
    // After a pause or a hitch, carry on from where things were instead of leaping ahead.
    const dt = Math.min(0.034, Math.max(0.001, (time - last) / 1000));
    last = time;
    now += dt * 1000;

    let busy = waiting.length > 0;
    for (const upload of waiting.splice(0, 3)) upload();
    const move = (s) => {
      if (calm.matches) snap(s);
      else if (step(s, dt)) busy = true;
    };
    [veil, room, words, eye.x, eye.y, ...boards.map((b) => b.y)].forEach(move);
    for (const actor of actors.values()) {
      springsOf(actor).forEach(move);
      if (actor.flight) {
        if (calm.matches || now >= actor.flight.start + actor.flight.time) actor.flight = null;
        else busy = true;
      }
      // Faded out in the hand: it is back on its shelf by the time anyone looks, and the next can come in.
      if (actor.leaving && actor.fade.value < 0.12) {
        busy = true;
        const next = actors.get(heldKey);
        if (next) next.fade.target = 1;
        actor.leaving = false;
        [actor.held, actor.turn, actor.nudge].forEach((s) => snap(s, 0));
        snap(actor.fade, 1);
      }
    }
    draw();
    host.toggleAttribute('data-holding', [...actors.values()].some((a) => a.held.value > 0.03));
    if (busy) wake();
  };

  const wake = () => {
    if (frame || !host || !painter) return;
    // Time stood still while nothing moved.
    if (performance.now() - last > 60) last = performance.now() - 8;
    frame = requestAnimationFrame(tick);
  };

  /* What the page can ask for */

  const readColors = () => {
    const css = getComputedStyle(host);
    const get = (name) => color(css.getPropertyValue(name));
    paint = {
      page: get('--page'),
      board: get('--board'),
      boardTop: get('--board-top'),
      boardUnder: get('--board-under'),
      boardShade: get('--board-shade'),
      boardEdge: get('--board-edge'),
      light: get('--light'),
      wall: get('--wall'),
      bookShade: get('--book-shade'),
      text: css.getPropertyValue('--text'),
      soft: css.getPropertyValue('--text-soft'),
    };
  };

  const label = () => {
    if (!painter || !shelves || !paint) return;
    boards.forEach((b, i) => {
      if (b.image) painter.forget(b.image);
      const source = paintLabels(shelves.boards[i].labels, {
        width: shelves.width + OUT * 2,
        height: BOARD,
        inset: OUT,
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        text: paint.text,
        soft: paint.soft,
        counts: shelves.counts,
      });
      b.image = painter.picture(source, { plain: true });
    });
  };

  const place = () => {
    if (!shelves) return;
    const box = shelves.el.getBoundingClientRect();
    shelves.left = box.left + window.scrollX;
    shelves.top = box.top + window.scrollY;
  };

  /** Books on shelves. Given a new `order`, they fly to it; otherwise they just stand where told. */
  const setShelves = ({ el, order, spots, boards: next, width, scale, counts }) => {
    const before = shelves;
    peek = null;
    snap(room, 1);
    shelves = { el, order, boards: next, width, scale, counts };
    place();
    const fly = before && before.order !== order && before.width === width && host && painter && !calm.matches;

    const flying = [];
    const edge = window.innerHeight + 420;
    for (const [key, actor] of actors) {
      const to = spots.get(key);
      const { flight } = actor;
      const from = flight ? pose(flight.from, flight.to, Math.max(0, (now - flight.start) / flight.time), flight.lane) : actor.spot;
      actor.spot = to;
      actor.flight = null;
      if (!fly || !from || distance(from, to) < 1) continue;
      const seen = (s) => s.y + shelves.top - window.scrollY > -60 && s.y + shelves.top - window.scrollY < edge;
      if (!seen(from) && !seen(to)) continue;
      flying.push({ actor, from, to, start: flight ? 0 : to.turn * WAVE, time: flightTime(from, to), w: to.w, h: to.h });
    }
    if (flying.length) {
      const lanes = assignLanes(flying);
      flying.forEach(({ actor, from, to, start, time }, i) => {
        actor.flight = { from, to, start: now + start, time, lane: lanes[i] };
      });
    }

    const old = boards;
    boards = next.map(({ y }, i) => {
      const s = spring(fly ? (old[i]?.y.value ?? y + 120) : y, 7);
      s.target = y;
      return { y: s, image: null, last: i === next.length - 1 };
    });
    if (painter) old.forEach((b) => b.image && painter.forget(b.image));
    label();
    if (fly) {
      snap(words, 0);
      words.target = 1;
    }
    wake();
  };

  /** One book beside a list, standing in `el`. */
  const setPeek = ({ el, key }) => {
    const changed = peek && peek.key !== key;
    const actor = actors.get(key);
    shelves = null;
    peek = { el, key, box: { x: 0, y: 0 } };
    for (const a of actors.values()) a.flight = null;
    dress(actor);
    if (changed && heldKey === null) {
      snap(actor.hover, 0);
      snap(actor.nudge, 0);
      actor.nudge.value = 14;
    }
    wake();
  };

  /** Takes a book in the hand, or puts back whatever is there. `way` is 1 or -1 when paging from another. */
  const hold = (key, way = 0) => {
    if (key === heldKey) return;
    const [old, next] = [actors.get(heldKey), actors.get(key)];
    heldKey = key;
    if (next) dress(next);
    if (old && next) {
      old.leaving = true;
      old.fade.target = 0;
      old.nudge.target = -46 * way;
      next.leaving = false;
      [next.held, next.turn].forEach((s) => snap(s, 1));
      snap(next.fade, 0);
      snap(next.nudge, 46 * way);
      next.nudge.target = 0;
    } else {
      if (old) old.held.target = old.turn.target = 0;
      if (next) {
        next.leaving = false;
        next.held.target = next.turn.target = 1;
        next.fade.target = 1;
        next.hover.target = 0;
      }
      veil.target = next ? 1 : 0;
    }
    wake();
  };

  /** Where a held book goes: the middle of a box in the window, and how large. */
  const setHand = (next) => {
    hand = next;
    wake();
  };

  const point = (key, on) => {
    const actor = actors.get(key);
    if (!actor || calm.matches) return;
    actor.hover.target = on ? 1 : 0;
    wake();
  };

  /** Puts the stage on the page. Returns how to take it off. */
  const mount = (el) => {
    if (!ready()) return undefined;
    host = el;
    host.append(canvas);
    readColors();
    place();
    label();
    warm();

    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || calm.matches || heldKey) return;
      eye.x.target = e.clientX / window.innerWidth - 0.5;
      eye.y.target = e.clientY / window.innerHeight - 0.5;
      wake();
    };
    const onResize = () => {
      place();
      wake();
    };
    const theme = new MutationObserver(() => {
      readColors();
      label();
      wake();
    });
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    const size = new ResizeObserver(onResize);
    size.observe(host);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onMove, { passive: true });
    // Labels wait on their typeface like the spines do.
    document.fonts.ready.then(() => {
      if (host) {
        label();
        wake();
      }
    });
    // The first picture is on the page before the browser paints it.
    last = performance.now() - 16;
    tick(performance.now());

    return () => {
      cancelAnimationFrame(frame);
      frame = 0;
      theme.disconnect();
      size.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      canvas.remove();
      host = null;
      shelves = null;
      peek = null;
      heldKey = null;
      snap(veil, 0);
      for (const actor of actors.values()) {
        actor.spot = null;
        actor.flight = null;
        actor.leaving = false;
        [actor.held, actor.turn, actor.hover, actor.nudge].forEach((s) => snap(s, 0));
        snap(actor.fade, 1);
      }
    };
  };

  return { works: () => ready() !== null, warm, mount, setShelves, setPeek, setHand, hold, point };
}
