import { bookSize } from './shelving.js';

/** What a point on a book is made of. The shader reads these. */
const BOARD_SIDE = 0;
const COVER = 1;
const PAGES = 2;
const SPINE = 3;

const THICK = 1.5; // cover board
const INSET = 1.8; // how far the pages sit inside the covers
const ARC = 8; // strips that make up the curve of the spine

/**
 * A book as triangles: two boards, a block of pages set in from them, and a rounded spine.
 * Its origin is the middle of the bottom edge, y points down and z towards you.
 * Each vertex is x, y, z, normal x, y, z, u, v, material.
 */
export function bookMesh(book) {
  const { width: w, height: h, depth: d } = bookSize(book);
  const out = [];
  const [l, r, f, b] = [-w / 2, w / 2, d / 2, -d / 2];

  // Corners run clockwise from the top left as you look at the face.
  const quad = (corners, normal, material, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(...corners[i], ...normal, ...uv[i], material);
  };

  const board = (zFront, zBack, outside, inside) => {
    quad([[l, -h, zFront], [r, -h, zFront], [r, 0, zFront], [l, 0, zFront]], [0, 0, 1], outside);
    quad([[r, -h, zBack], [l, -h, zBack], [l, 0, zBack], [r, 0, zBack]], [0, 0, -1], inside);
    quad([[r, -h, zFront], [r, -h, zBack], [r, 0, zBack], [r, 0, zFront]], [1, 0, 0], BOARD_SIDE);
    quad([[l, -h, zBack], [r, -h, zBack], [r, -h, zFront], [l, -h, zFront]], [0, -1, 0], BOARD_SIDE);
    quad([[l, 0, zFront], [r, 0, zFront], [r, 0, zBack], [l, 0, zBack]], [0, 1, 0], BOARD_SIDE);
  };
  board(f, f - THICK, COVER, BOARD_SIDE);
  board(b + THICK, b, BOARD_SIDE, BOARD_SIDE);

  // Pages. v runs across the thickness, so the shader can rule it into leaves.
  const [pr, pt, pb, pf, pk] = [r - INSET, -h + INSET, -INSET, f - THICK, b + THICK];
  quad([[l, pt, pk], [pr, pt, pk], [pr, pt, pf], [l, pt, pf]], [0, -1, 0], PAGES);
  quad([[pr, pt, pf], [pr, pt, pk], [pr, pb, pk], [pr, pb, pf]], [1, 0, 0], PAGES, [[0, 1], [0, 0], [1, 0], [1, 1]]);
  quad([[l, pb, pf], [pr, pb, pf], [pr, pb, pk], [l, pb, pk]], [0, 1, 0], PAGES);

  // Spine, from the back board round to the front.
  const bulge = Math.min(5, d * 0.12);
  const at = (i) => {
    const t = i / ARC;
    const a = (t - 0.5) * Math.PI * 0.72;
    return { t, z: b + d * t, x: l - bulge * Math.cos((t - 0.5) * Math.PI), n: [-Math.cos(a), 0, Math.sin(a)] };
  };
  for (let i = 0; i < ARC; i++) {
    const [p, q] = [at(i), at(i + 1)];
    const corners = [[p.x, -h, p.z, p.n, p.t, 0], [q.x, -h, q.z, q.n, q.t, 0], [q.x, 0, q.z, q.n, q.t, 1], [p.x, 0, p.z, p.n, p.t, 1]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z, n, u, v] = corners[k];
      out.push(x, y, z, ...n, u, v, SPINE);
    }
    quad([[p.x, -h, p.z], [l, -h, p.z], [l, -h, q.z], [q.x, -h, q.z]], [0, -1, 0], BOARD_SIDE);
  }
  return new Float32Array(out);
}

export const STRIDE = 9;
