// Clothes for the figure. Each piece is a few tubes of cloth hung around the body: a trunk, two sleeves, or a seat and two legs.
// The front carries the product photo. The back is the same photo's plain side panel, because the shops only have front photos.
// Everything is measured from the body it hangs on, so one photo fits every build. No drawing here, so it can be tested.
import type { Garment } from "./figure";
import { normalsOf, PART, type Body } from "./figure-body";

export interface Mesh {
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  index: Uint32Array;
}

/** Points around one ring. 0 is the front, a quarter of the way is the figure's left. */
export const K = 56;
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- Reading the photo ----------

/** Where the cloth is in each row of a photo. All in shares of the photo's height, x from the centre line. */
export interface Cut {
  rows: number;
  /** Half width of the trunk. For trousers, of the whole piece. */
  half: Float32Array;
  /** Edges of the sleeve or leg, on the photo's right-hand side. */
  inner: Float32Array;
  outer: Float32Array;
}

const ROWS = 100;

/** Reads the cut from the photo's transparency. `alpha(x, y)` in pixels. */
export function readCut(g: Garment, w: number, h: number, alpha: (x: number, y: number) => number): Cut {
  const half = new Float32Array(ROWS), inner = new Float32Array(ROWS), outer = new Float32Array(ROWS);
  const mid = (w - 1) / 2;
  let clear = -1;
  const cuffIn = g.cuff ? g.cuff.x - g.cuff.w / 2 : 0;
  for (let j = 0; j < ROWS; j++) {
    const v = (j + 0.5) / ROWS, y = Math.min(h - 1, Math.floor(v * h));
    // Runs of cloth to the right of the centre, and the matching left edge, averaged so a tilted photo still hangs straight.
    const side = (d: 1 | -1) => {
      const runs: [number, number][] = [];
      let s = -1;
      for (let i = 0; i <= mid + 1; i++) {
        const x = Math.round(mid + d * i), on = x >= 0 && x < w && alpha(x, y) > 127;
        if (on && s < 0) s = i;
        if (!on && s >= 0) { if (i - s > h * 0.012) runs.push([s / h, (i - 1) / h]); s = -1; }
      }
      return runs;
    };
    const R = side(1), L = side(-1);
    const edge = Math.max(R.at(-1)?.[1] ?? 0, L.at(-1)?.[1] ?? 0);
    outer[j] = edge;
    if (g.kind === "trousers") {
      const a = R.at(-1), b = L.at(-1), split = v > (g.fork ?? 0.4);
      half[j] = ((a?.[1] ?? 0) + (b?.[1] ?? 0)) / 2 || half[j - 1] || 0.2;
      outer[j] = half[j];
      inner[j] = split ? ((a?.[0] ?? 0) + (b?.[0] ?? 0)) / 2 : 0;
      continue;
    }
    // Where a sleeve hangs clear of the trunk the gap says where the trunk ends. Where they touch, follow the armhole.
    const guess = lerp((g.shoulder ?? 0.3) * 0.82, Math.max(cuffIn, (g.shoulder ?? 0.3) * 0.74), (v - 0.25) / Math.max(0.1, (g.cuff?.y ?? 0.7) - 0.25));
    const gap = v > 0.22 && R.length > 1 && L.length > 1 && R[0][0] < 0.02;
    const past = v > (g.cuff?.y ?? 1);
    half[j] = gap ? (R[0][1] + L[0][1]) / 2 : past ? Math.min(edge, (R[0]?.[1] ?? edge), (L[0]?.[1] ?? edge)) : Math.min(edge, guess);
    inner[j] = gap ? (R[1][0] + L[1][0]) / 2 : half[j];
    if (clear < 0 && (gap || past)) clear = j;
  }
  // Photos are darkest in the crook of the arm. Keep the trunk's edge clear of it, or the shadow ends up on the ribs.
  if (g.kind !== "trousers" && clear > 0) {
    const to = half[Math.min(ROWS - 1, clear + 8)] * 0.93, start = Math.round(ROWS * 0.17), was = half[start];
    for (let j = start; j < Math.min(ROWS, clear + 14); j++) half[j] = Math.min(half[j], lerp(was, to, (j - start) / Math.max(1, clear - 4 - start)));
  }
  return { rows: ROWS, half, inner, outer };
}

const read = (a: Float32Array, v: number) => {
  const x = Math.min(a.length - 1, Math.max(0, v * a.length - 0.5)), i = Math.floor(x);
  return lerp(a[i], a[Math.min(a.length - 1, i + 1)], x - i);
};

// ---------- Measuring the body ----------

interface Ring {
  y: number;
  x: number;
  z: number;
  /** Distance from the middle to the cloth, all the way round. */
  r: Float32Array;
}
export const DIR = Array.from({ length: K }, (_, i) => [Math.sin((i / K) * 2 * Math.PI), Math.cos((i / K) * 2 * Math.PI)] as const);

/** A tape measure pulled around the body at one height: the outline of everything it touches. */
export function tape(points: number[][], x: number, z: number): Float32Array | null {
  if (points.length < 6) return null;
  const p = points.map(([a, b]) => [a - x, b - z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const chain = (list: number[][]) => {
    const c: number[][] = [];
    for (const q of list) { while (c.length > 1 && cross(c[c.length - 2], c[c.length - 1], q) <= 0) c.pop(); c.push(q); }
    c.pop();
    return c;
  };
  const hull = [...chain(p), ...chain([...p].reverse())];
  const r = new Float32Array(K);
  for (let i = 0; i < K; i++) {
    const [dx, dz] = DIR[i];
    let best = 0;
    for (let e = 0; e < hull.length; e++) {
      const a = hull[e], b = hull[(e + 1) % hull.length];
      const ex = b[0] - a[0], ez = b[1] - a[1], det = ex * dz - ez * dx;
      if (Math.abs(det) < 1e-9) continue;
      const t = (ex * a[1] - ez * a[0]) / det, s = (dx * a[1] - dz * a[0]) / det;
      if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6) best = Math.max(best, t);
    }
    r[i] = best;
  }
  return r;
}

type Slice = (y: number) => number[][];
/** Cuts straight through the chosen parts of the body at a height and returns the outline's points. */
export function slicer(b: Body, want: (part: number, x: number, y: number) => boolean): Slice {
  const ok = new Uint8Array(b.part.length), P = b.position;
  for (let i = 0; i < ok.length; i++) ok[i] = want(b.part[i], P[i * 3], P[i * 3 + 1]) ? 1 : 0;
  // Edges filed by height, two centimetres to a drawer.
  const drawers: number[][] = [];
  for (let t = 0; t < b.skinTriangles * 3; t += 3) for (let e = 0; e < 3; e++) {
    const p = b.triangles[t + e], q = b.triangles[t + ((e + 1) % 3)];
    if (p > q || !ok[p] || !ok[q]) continue; // each edge once
    const lo = Math.min(P[p * 3 + 1], P[q * 3 + 1]), hi = Math.max(P[p * 3 + 1], P[q * 3 + 1]);
    for (let d = Math.max(0, Math.floor(lo / 2)); d <= Math.floor(hi / 2); d++) (drawers[d] ??= []).push(p, q);
  }
  return (y) => {
    const out: number[][] = [], list = drawers[Math.floor(y / 2)] ?? [];
    for (let i = 0; i < list.length; i += 2) {
      const p = list[i] * 3, q = list[i + 1] * 3, a = P[p + 1] - y, c = P[q + 1] - y;
      if (a * c > 0 || a === c) continue;
      const t = a / (a - c);
      out.push([P[p] + (P[q] - P[p]) * t, P[p + 2] + (P[q + 2] - P[p + 2]) * t]);
    }
    return out;
  };
}
const middle = (pts: number[][]) => {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const [x, z] of pts) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
  return [(a + b) / 2, (c + d) / 2];
};

/** Evens out a stack of rings, up and down and around, so cloth reads as cloth and not as skin. Never tighter than `least`. */
function settle(rings: Ring[], passes: number, least?: Float32Array[]) {
  for (let n = 0; n < passes; n++) {
    const old = rings.map((r) => Float32Array.from(r.r));
    for (let j = 0; j < rings.length; j++) for (let i = 0; i < K; i++) {
      const up = old[Math.max(0, j - 1)][i], down = old[Math.min(rings.length - 1, j + 1)][i];
      const v = old[j][i] * 0.4 + (up + down) * 0.18 + (old[j][(i + 1) % K] + old[j][(i + K - 1) % K]) * 0.12;
      rings[j].r[i] = least ? Math.max(v, least[j][i]) : v;
    }
  }
}

// ---------- Building ----------

/** Joins rings, top to bottom, into cloth. The ring is closed with a second copy of the first point so textures can meet at the back. */
function weave(rings: Ring[], uv: (j: number, i: number, turn: number) => [number, number]): Mesh {
  const C = K + 1, n = rings.length * C;
  const position = new Float32Array(n * 3), uvs = new Float32Array(n * 2), index: number[] = [];
  const same: [number, number][] = [];
  rings.forEach((g, j) => {
    for (let c = 0; c < C; c++) {
      // Start at the back, so the join is where nobody looks for it.
      const i = (c + K / 2) % K, at = j * C + c;
      position.set([g.x + DIR[i][0] * g.r[i], g.y, g.z + DIR[i][1] * g.r[i]], at * 3);
      uvs.set(uv(j, i, c / K - 0.5), at * 2);
      if (j && c) { const a = at - C - 1, b = at - C, d = at - 1; index.push(a, d, b, b, d, at); }
    }
    same.push([j * C, j * C + K]);
  });
  return { position, uv: uvs, index: Uint32Array.from(index), normal: normalsOf(position, index, same) };
}

/** From a share of the half width (-1 to 1 across the front) and the photo's row to texture coordinates. */
const tex = (g: Garment, u: number, v: number): [number, number] => [0.5 + u / g.aspect, 1 - v];

/** How far across the front a point is, -1 to 1: mostly as seen from the front, a little by distance along the cloth so sides don't smear. */
const across = (g: Ring, i: number, turn: number) => {
  const wide = Math.max(g.r[K / 4], g.r[(3 * K) / 4]);
  return lerp(Math.max(-1, Math.min(1, (DIR[i][0] * g.r[i]) / wide)), turn * 4, 0.28);
};

export interface Fit {
  /** Extra room, in centimetres. */
  ease: number;
  /** Worn under a jacket: lies flat until this height, sleeves hidden. */
  under?: number;
  /** Pieces already on, which this one has to go over. */
  over?: Dressed[];
}
export interface Dressed {
  parts: Mesh[];
  /** Lowest and highest point of the cloth, and where the sleeves stop. */
  top: number;
  hem: number;
  sleeveEnd?: number;
  /** The cloth's outline at a height. */
  outline: (y: number) => number[][];
}

/** Points around every ring near a height, so the next piece can go over this one. */
const outlineOf = (stacks: Ring[][]) => (y: number) => {
  const out: number[][] = [];
  for (const rings of stacks) for (let j = 1; j < rings.length; j++) {
    const a = rings[j - 1], b = rings[j];
    if (y > a.y || y < b.y) continue;
    const t = (a.y - y) / (a.y - b.y || 1);
    for (let i = 0; i < K; i += 2) { const r = lerp(a.r[i], b.r[i], t); out.push([lerp(a.x, b.x, t) + DIR[i][0] * r, lerp(a.z, b.z, t) + DIR[i][1] * r]); }
  }
  return out;
};

const LENGTH: Record<string, number> = { shirt: 0.43, polo: 0.4, kurta: 0.565, blazer: 0.432, bandhgala: 0.438 };
/** Where plain cloth starts, from the middle of the photo: past the buttons and plackets. */
const PANEL: Record<string, number> = { shirt: 0.05, polo: 0.1, kurta: 0.1 };

export function dressUpper(g: Garment, cut: Cut, b: Body, fit: Fit): Dressed {
  const H = b.height, jacket = g.kind === "blazer" || g.kind === "bandhgala";
  const stand = H * (g.kind === "kurta" || g.kind === "bandhgala" ? 0.018 : 0.012);
  // The collar sits where the neck rises clear of the shoulders, which is higher on a heavier build.
  const throat = slicer(b, (p) => p === PART.torso || p === PART.neck || p === PART.head);
  const girth = (y: number) => Math.max(0, ...throat(y).map((q) => Math.abs(q[0])));
  let slim = Infinity;
  for (let y = b.joint.neck[1]; y < b.joint.neck[1] + H * 0.045; y += 0.5) slim = Math.min(slim, girth(y));
  let base = b.joint.neck[1] - H * 0.004;
  while (girth(base) > slim * 1.16 && base < b.joint.neck[1] + H * 0.045) base += 0.4;
  const top = base + stand;
  const length = H * LENGTH[g.kind] + (base - b.joint.neck[1]) * 0.6;
  const ease = fit.ease + (jacket ? 2.1 : fit.under !== undefined ? 0.5 : 1.3);
  const tight = fit.under !== undefined;
  const below = slicer(b, (p, x) => p === PART.torso || p === PART.neck || p === PART.legL || p === PART.legR || ((p === PART.armL || p === PART.armR) && Math.abs(x) < b.joint.shoulder[0] * 0.98));
  // Over the shoulders it follows the slope of the arm as far as the seam, where the sleeve takes over.
  const over = slicer(b, (p) => p === PART.torso || p === PART.neck || p === PART.armL || p === PART.armR);
  const seam = b.joint.shoulder[0] * 1.04, armpit = b.joint.shoulder[1] - H * 0.045;
  const trunk = (y: number) => (y < armpit ? below(y) : over(y).map(([x, z]) => [Math.max(-seam, Math.min(seam, x)), z]));
  const n = 72;
  const rings: Ring[] = [], v: number[] = [];
  const lift = jacket ? 1.5 : 0.9; // cloth lies on top of the shoulders, not through them
  const shoulderCm = b.joint.shoulder[0] + H * 0.03;
  const perShare = shoulderCm / (g.shoulder ?? 0.3); // centimetres for one photo height, across
  for (let j = 0; j < n; j++) {
    // Rows sit closer together over the shoulders, where the shape changes fastest.
    const t = j / (n - 1), s = t < 0.4 ? (t / 0.4) * 0.2 : 0.2 + ((t - 0.4) / 0.6) * 0.8;
    const y = top - s * length;
    // The collar can stand above the last of the neck, so measure where there is something to measure.
    let pts = trunk(y - lift);
    for (let d = 0.5; pts.length < 6 && d < 12; d += 0.5) pts = trunk(y - lift - d);
    const [, z] = middle(pts);
    const r = tape(pts, 0, z) ?? Float32Array.from(rings[j - 1].r);
    for (let i = 0; i < K; i++) r[i] += ease * smooth(0, 0.12, s) + (jacket ? 1.5 : 0.7) * (1 - smooth(0, 0.12, s));
    const worn = (fit.over ?? []).flatMap((d) => d.outline(y));
    if (worn.length) {
      const o = tape(worn, 0, z);
      if (o) for (let i = 0; i < K; i++) r[i] = Math.max(r[i], o[i] + (jacket ? 0.9 : 0.6));
    }
    rings.push({ y, x: 0, z, r });
    v.push(s);
  }
  const body = rings.map((r) => Float32Array.from(r.r));
  // Cloth hangs from the widest point above it instead of following every hollow.
  const hang = rings.findIndex((r) => r.y < b.joint.shoulder[1] - H * 0.045);
  const line = g.kind === "polo" || g.kind === "shirt" ? 0.992 : jacket ? 0.988 : 0.995;
  for (let j = hang + 1; j < n; j++) {
    const flat = tight && rings[j].y > fit.under!;
    for (let i = 0; i < K; i++) {
      const z = rings[j].z - rings[j - 1].z; // keep the hang vertical when the body's middle moves
      const above = rings[j - 1].r[i] - DIR[i][1] * z;
      if (!flat) rings[j].r[i] = Math.max(rings[j].r[i], above * (fit.ease < 0 ? line - 0.006 : line));
    }
    if (flat) continue;
    // At least as wide as the photo says, so a boxy polo looks boxy and a kurta flares.
    const want = Math.min(read(cut.half, v[j]) * perShare * (jacket ? 0.97 : 0.93), rings[j].r[K / 4] + (g.kind === "kurta" ? 3 : 1.6));
    const add = Math.max(0, want - rings[j].r[K / 4]) * smooth(0, 14, j - hang);
    for (let i = 0; i < K; i++) rings[j].r[i] += add * (0.35 + 0.65 * DIR[i][0] ** 2);
  }
  settle(rings, 5, body);

  const start = PANEL[g.kind] ?? 0.075;
  const winged = g.kind === "shirt" || g.kind === "polo"; // collars with points, which the shoulders must not borrow
  const band = jacket ? 0.03 : g.kind === "kurta" ? 0.03 : 0.045;
  const collar = g.kind === "blazer" ? [0.13, 0.16, 0.1] : g.kind === "shirt" ? [0.094, 0.112, 0.055] : g.kind === "polo" ? [0.128, 0.15, 0.075] : [0.082, 0.094, 0.05];
  // A jacket's back is cut from the one plain patch on its front: under the lapels, above the pocket flaps.
  const backRow = (s: number) => {
    if (!jacket) return s;
    const d = (s / 0.24) % 2;
    return 0.43 + 0.24 * (d < 1 ? d : 2 - d);
  };
  /** Rows above a limit are read back down the photo, so a pattern repeats instead of smearing. */
  const mirror = (s: number, limit: number) => (s < limit ? 2 * limit - s : s);
  const parts = [weave(rings, (j, i, turn) => {
    const s = v[j], hw = read(cut.half, s) * 0.96;
    if (Math.abs(turn) <= 0.25) {
      const u = across(rings[j], i, turn) * hw;
      // At the sides of the neck the collar closes round it, so the neckline never gapes over the shoulder.
      if (winged && s >= band && s < 0.19 && Math.abs(turn) > 0.17) return tex(g, Math.sign(turn) * Math.max(Math.abs(u), 0.17), 0.19);
      return tex(g, s < 0.15 && Math.abs(turn) > 0.14 ? Math.sign(turn) * Math.max(Math.abs(u), collar[0]) : u, s);
    }
    const a = (0.5 - Math.abs(turn)) * 4; // 0 at the middle of the back, 1 at the side
    // The back of the collar, cut from the front one. Below it, plain cloth instead of the collar's points.
    if (s < band) return tex(g, -lerp(collar[0], collar[1], a), collar[2] + s * 0.3);
    const row = lerp(mirror(backRow(s), winged ? 0.3 : 0.2), s, smooth(0.86, 1, a) * (jacket ? smooth(0.2, 0.3, s) : 1)), wide = read(cut.half, row) * 0.96;
    const from = Math.min(start, wide * 0.8);
    // Take the photo's left side: breast pockets and pocket squares sit on the right.
    return tex(g, -Math.max(from + (wide - from) * a, row < 0.16 ? collar[0] : 0), Math.min(winged ? mirror(row, 0.19) : row, 0.995));
  })];

  let sleeveEnd: number | undefined;
  if (!tight && g.cuff) {
    for (const side of [1, -1]) {
      const { rings: arm, v: row, end } = sleeve(g, b, cut, side, ease, perShare);
      sleeveEnd = end;
      parts.push(weave(arm, (j, i, turn) => {
        const s = row[j], lo = read(cut.inner, s), hi = Math.max(lo + 0.02, read(cut.outer, s) * 0.955);
        const t = Math.abs(turn) <= 0.25 ? across(arm[j], i, turn) : Math.sign(turn) * (0.5 - Math.abs(turn)) * 4;
        return tex(g, side * lerp(lo + 0.006, hi, (t * side + 1) / 2), s);
      }));
    }
  }
  return { parts, top, hem: top - length, sleeveEnd, outline: outlineOf([rings]) };
}

function sleeve(g: Garment, b: Body, cut: Cut, side: number, ease: number, perShare: number) {
  const H = b.height, short = g.kind === "polo";
  const want = side > 0 ? PART.armL : PART.armR, hand = side > 0 ? PART.handL : PART.handR;
  const arm = slicer(b, (p, x, y) => ((p === want || (p === PART.torso && y > b.joint.shoulder[1])) && x * side > b.joint.shoulder[0] * 0.7) || (p === hand && y > b.joint.wrist[1] - 1));
  // The sleeve starts just inside the seam, where the shoulder's slope is still under the panel.
  let crown = b.joint.shoulder[1] + H * 0.05;
  while (crown > b.joint.shoulder[1] && Math.max(0, ...arm(crown).map((q) => q[0] * side)) < b.joint.shoulder[0] * 0.98) crown -= 0.25;
  const reach = b.joint.shoulder[1] - b.joint.wrist[1];
  // Full sleeves end at the wrist, rolled ones where the photo rolls them, short ones above the elbow.
  const share = short ? 0.44 : g.kind === "blazer" || g.kind === "bandhgala" ? 0.98 : Math.min(0.97, Math.max(0.72, ((g.cuff!.y - 0.1) * LENGTH[g.kind] * H) / reach * 1.06));
  const end = b.joint.shoulder[1] - reach * share;
  const n = 46, rings: Ring[] = [], v: number[] = [];
  const cuffHalf = (g.cuff!.w / 2) * perShare, lift = g.kind === "blazer" || g.kind === "bandhgala" ? 1.5 : 0.9;
  // The photo's sleeve starts where its shoulder reaches full width.
  let first = 0;
  while (first < cut.rows * 0.3 && cut.outer[first] < (g.shoulder ?? 0.3) * 0.92) first++;
  const from = (first + 1) / cut.rows;
  const cuts = Array.from({ length: n }, (_, j) => {
    const t = j / (n - 1), y = lerp(crown + lift, end, t < 0.3 ? (t / 0.3) * 0.2 : 0.2 + ((t - 0.3) / 0.7) * 0.8);
    return { y, pts: arm(y - lift * smooth(b.joint.shoulder[1] - 14, b.joint.shoulder[1], y)) };
  });
  // The arm's middle, evened out: the shoulder's outline changes suddenly at the armpit, a sleeve doesn't.
  let line = cuts.map((c) => (c.pts.length > 5 ? middle(c.pts) : null)) as number[][];
  line = line.map((m, j) => m ?? line.slice(j).find(Boolean) ?? line.slice(0, j).findLast(Boolean)!);
  for (let pass = 0; pass < 8; pass++) line = line.map((m, j) => [0, 1].map((k) => (line[Math.max(0, j - 1)][k] + 2 * m[k] + line[Math.min(n - 1, j + 1)][k]) / 4));
  for (let j = 0; j < n; j++) {
    const { y, pts } = cuts[j], [x, z] = line[j];
    const r = tape(pts, x, z) ?? new Float32Array(K).fill(0.4);
    // As wide as the shoulder panel it runs into, but lying just under it front and back, so the seam is a clean line.
    const tuck = 0.7 * smooth(b.joint.shoulder[1] - 16, b.joint.shoulder[1] - 6, y);
    for (let i = 0; i < K; i++) r[i] += ease - tuck * Math.abs(DIR[i][1]);
    // Open up towards the photo's cuff width.
    const least = Math.min(cuffHalf * (short ? 0.92 : 0.82), H * (short ? 0.052 : 0.036));
    for (let i = 0; i < K; i++) r[i] = Math.max(r[i], least * (1 - smooth(end, crown - 8, y)) || 0);
    rings.push({ y, x, z, r });
    v.push(lerp(from, g.cuff!.y * (g.cuff!.y > 0.9 ? 0.955 : 0.99), (crown + lift - y) / (crown + lift - end)));
  }
  settle(rings, 6);
  return { rings, v, end };
}

export function dressLower(g: Garment, cut: Cut, b: Body, fit: Fit): Dressed {
  const H = b.height, waist = H * 0.6 + (b.joint.hip[1] - H * 0.533), hem = H * 0.018;
  const seat = b.joint.hip[1] - H * 0.068; // where the legs part
  const fork = g.fork ?? 0.4, half = cut.half;
  const perShare = (H * 0.0985) / (g.waist ?? 0.2);
  const all = slicer(b, (p) => p === PART.torso || p === PART.legL || p === PART.legR);
  const rowAt = (y: number) => (y > seat ? lerp(0, fork, (waist - y) / (waist - seat)) : lerp(fork, 1, (seat - y) / (seat - hem)));
  const ease = 0.95 + Math.max(-0.3, fit.ease * 0.6);

  const hips: Ring[] = [];
  const n = 26, low = seat - H * 0.008;
  for (let j = 0; j < n; j++) {
    const y = lerp(waist, low, j / (n - 1)), pts = all(y), [, z] = middle(pts);
    const r = tape(pts, 0, z)!;
    for (let i = 0; i < K; i++) r[i] += ease * (j < 2 ? 0.7 : 1);
    hips.push({ y, x: 0, z, r });
  }
  settle(hips, 3, hips.map((h) => Float32Array.from(h.r)));
  const stacks = [hips];
  const parts = [weave(hips, (j, i, turn) => {
    const s = Math.max(0.004, rowAt(hips[j].y)), hw = read(half, s) * 0.98;
    if (Math.abs(turn) <= 0.25) return tex(g, across(hips[j], i, turn) * hw, s);
    const a = (0.5 - Math.abs(turn)) * 4;
    return tex(g, -lerp(hw * 0.28, hw, a), s); // past the fly
  })];

  for (const side of [1, -1]) {
    const own = side > 0 ? PART.legL : PART.legR;
    const leg = slicer(b, (p, x) => p === own || (p === PART.torso && x * side > 0) || (p === PART.foot && x * side > 0));
    const rings: Ring[] = [], m = 60, from = seat + H * 0.045;
    const ankle = b.joint.ankle;
    for (let j = 0; j < m; j++) {
      const y = lerp(from, hem, j / (m - 1));
      const pts = leg(Math.max(y, ankle[1] + 2)).filter((p) => p[0] * side > -0.4);
      const [x, z] = middle(pts);
      const r = tape(pts, x, z)!;
      for (let i = 0; i < K; i++) r[i] += ease * 1.15;
      rings.push({ y, x, z, r });
    }
    const body = rings.map((r) => Float32Array.from(r.r));
    for (let j = 1; j < m; j++) {
      const s = rowAt(rings[j].y), below = smooth(seat, seat - H * 0.1, rings[j].y);
      const photo = ((read(cut.outer, s) - read(cut.inner, s)) / 2) * perShare * 0.76 * (1 + fit.ease * 0.025); // laid flat, a leg is wider than it hangs
      for (let i = 0; i < K; i++) {
        // Straight fall: no narrower than the photo's leg, and easing in slowly below the thigh and calf.
        const shift = DIR[i][0] * (rings[j - 1].x - rings[j].x) + DIR[i][1] * (rings[j - 1].z - rings[j].z);
        const fall = (rings[j - 1].r[i] + shift) * 0.975;
        const cloth = photo * (0.93 + 0.07 * Math.abs(DIR[i][0])) * below;
        // The hem breaks forward over the shoe.
        const shoe = Math.max(0, DIR[i][1]) * 2.6 * b.k * (1 - smooth(H * 0.03, H * 0.085, rings[j].y));
        rings[j].r[i] = Math.max(rings[j].r[i], fall, cloth) + shoe * 0.12 + Math.max(0, -DIR[i][1]) * 0.5 * b.k * (1 - smooth(H * 0.02, H * 0.06, rings[j].y)); // and clears the heel
      }
    }
    settle(rings, 5, body);
    // The two legs meet at the middle and go no further.
    for (const g2 of rings) for (let i = 0; i < K; i++) {
      const d = DIR[i][0] * side;
      if (d < -0.05) g2.r[i] = Math.min(g2.r[i], (Math.abs(g2.x) - 0.12) / -d);
    }
    stacks.push(rings);
    parts.push(weave(rings, (j, i, turn) => {
      const s = Math.min(0.996, rowAt(rings[j].y)), lo = read(cut.inner, s) + 0.004, hi = read(cut.outer, s) * 0.985;
      const t = Math.abs(turn) <= 0.25 ? across(rings[j], i, turn) : Math.sign(turn) * (0.5 - Math.abs(turn)) * 4;
      return tex(g, side * lerp(lo, hi, (t * side + 1) / 2), s);
    }));
  }
  return { parts, top: waist, hem, outline: outlineOf(stacks) };
}
