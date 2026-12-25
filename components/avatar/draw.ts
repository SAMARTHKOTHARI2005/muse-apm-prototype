// Draws the avatar on a canvas: a simple faceless figure, dressed in the real product photos.
// Garments are drawn row by row, each row scaled to the body at that height, so one photo fits every build.
import { fitTrousers, fitUpper, type AvatarLook, type Body, type Fitting, type Garment } from "@/lib/figure";

export interface Worn {
  garment: Garment;
  img: HTMLImageElement;
}
export interface Outfit {
  top?: Worn;
  bottom?: Worn;
  footwear?: Worn;
  layer?: Worn;
}
export interface Stage {
  w: number;
  h: number;
  /** Pixels per centimetre. */
  s: number;
  cx: number;
  floor: number;
}

type Ctx = CanvasRenderingContext2D;

const layerCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** Photo -> body, one pixel row at a time: left sleeve, body, right sleeve. */
function wear({ garment: g, img }: Worn, fit: Fitting, st: Stage, opts: { opening?: "erase" | "only"; under?: { half: number; until: number; rest: boolean } } = {}): HTMLCanvasElement {
  const c = layerCanvas(st.w, st.h);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const U = g.aspect / 2; // photo half width, in garment heights
  const py = (cm: number) => st.floor - cm * st.s;
  const px = (cm: number) => st.cx + cm * st.s;
  const y0 = Math.floor(py(fit.top)), y1 = Math.ceil(py(fit.bottom));
  // Rows are laid out by walking down the photo finely and filling each screen row once.
  const steps = (y1 - y0) * 2;
  let done = y0;
  const inner = 0.27;
  for (let i = 0; i <= steps && done < y1; i++) {
    const v = i / steps;
    const y = py(fit.y(v));
    if (y < done) continue;
    const row = done;
    done++;
    const sy = Math.min(ih - 1, v * ih);
    const cuts = U > inner + 0.02 ? [-U, -inner, inner, U] : [-U, U];
    for (let k = 0; k < cuts.length - 1; k++) {
      const [a, b] = [cuts[k], cuts[k + 1]];
      const da = Math.round(px(fit.x(a, v))), db = Math.round(px(fit.x(b, v)));
      const sa = ((a + U) / (2 * U)) * iw, sb = ((b + U) / (2 * U)) * iw;
      if (db > da) ctx.drawImage(img, sa, sy, sb - sa, 1, da, row, db - da, 1);
    }
  }
  if (g.opening && opts.opening) {
    ctx.globalCompositeOperation = opts.opening === "erase" ? "destination-out" : "destination-in";
    ctx.fill(openingPath(g, fit, st));
    ctx.globalCompositeOperation = "source-over";
  }
  if (g.kind === "polo" || g.kind === "blazer" || g.kind === "bandhgala") {
    // These photos stop at a straight cut. A real hem curves slightly around the body.
    const low = fit.y(1), half = fit.x(0.3, 1);
    ctx.globalCompositeOperation = "destination-out";
    const p = new Path2D();
    p.moveTo(px(-half), py(low + 1.5));
    p.quadraticCurveTo(px(-half * 0.6), py(low + 0.1), px(0), py(low + 0.1));
    p.quadraticCurveTo(px(half * 0.6), py(low + 0.1), px(half), py(low + 1.5));
    p.lineTo(px(half), py(low - 4));
    p.lineTo(px(-half), py(low - 4));
    ctx.fill(p);
    ctx.globalCompositeOperation = "source-over";
  }
  if (opts.under) {
    // Under a jacket only the front shows. A kurta reappears below the jacket's hem; a tucked shirt doesn't.
    const { half, until, rest } = opts.under;
    const p = new Path2D();
    p.rect(px(-half), 0, half * 2 * st.s, py(until));
    if (rest) p.rect(0, py(until), st.w, st.h);
    ctx.globalCompositeOperation = "destination-in";
    ctx.fill(p);
  }
  return c;
}

function openingPath(g: Garment, fit: Fitting, st: Stage): Path2D {
  const pts = g.opening!.map(([u, v]) => [st.cx + fit.x(u, Math.max(0, v)) * st.s, st.floor - (v < 0 ? fit.top - v * 20 : fit.y(v)) * st.s]);
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  // Rounded through the points, sharp at the bottom of the V.
  const low = pts.reduce((m, q, i) => (q[1] > pts[m][1] ? i : m), 0);
  for (let i = 1; i < pts.length; i++) {
    const next = pts[i + 1];
    if (i === low || !next) p.lineTo(pts[i][0], pts[i][1]);
    else p.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + next[0]) / 2, (pts[i][1] + next[1]) / 2);
  }
  p.closePath();
  return p;
}

const HAIR_COLOUR = { base: "#2a211c", light: "#4a3a30" };

export function drawFigure(ctx: Ctx, st: Stage, b: Body, look: AvatarLook, o: Outfit) {
  const X = (cm: number) => st.cx + cm * st.s;
  const Y = (cm: number) => st.floor - cm * st.s;
  const { skin } = b;
  ctx.clearRect(0, 0, st.w, st.h);
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";

  const put = (c: HTMLCanvasElement, shadow = 0) => {
    ctx.save();
    if (shadow) {
      ctx.shadowColor = `rgba(20,16,12,${shadow})`;
      ctx.shadowBlur = 1.8 * st.s;
      ctx.shadowOffsetY = 0.7 * st.s;
    }
    ctx.drawImage(c, 0, 0);
    ctx.restore();
  };

  // Floor
  const g0 = ctx.createRadialGradient(X(0), Y(0.4), 0, X(0), Y(0.4), 34 * st.s);
  g0.addColorStop(0, "rgba(40,32,24,0.30)");
  g0.addColorStop(1, "rgba(40,32,24,0)");
  ctx.save();
  ctx.translate(0, Y(0.4));
  ctx.scale(1, 0.13);
  ctx.translate(0, -Y(0.4));
  ctx.fillStyle = g0;
  ctx.fillRect(X(-36), Y(36), 72 * st.s, 72 * st.s);
  ctx.restore();

  const upper = o.top ?? o.layer;
  const topFit = o.top && fitUpper(o.top.garment, b);
  const layerFit = o.layer && fitUpper(o.layer.garment, b);
  const legFit = o.bottom && fitTrousers(o.bottom.garment, b);
  const legX = legFit ? legFit.x(o.bottom!.garment.leg!.x, 1) : b.height * 0.062;

  const limb = (pts: [number, number][], widths: number[]) => {
    // A tapered limb: a chain of circles joined by quads, filled as one shape.
    const p = new Path2D();
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      p.moveTo(X(x1 + nx * widths[i]), Y(y1 + ny * widths[i]));
      p.lineTo(X(x2 + nx * widths[i + 1]), Y(y2 + ny * widths[i + 1]));
      p.lineTo(X(x2 - nx * widths[i + 1]), Y(y2 - ny * widths[i + 1]));
      p.lineTo(X(x1 - nx * widths[i]), Y(y1 - ny * widths[i]));
      p.closePath();
    }
    ctx.fill(p, "nonzero");
    for (let i = 0; i < pts.length; i++) {
      ctx.beginPath();
      ctx.arc(X(pts[i][0]), Y(pts[i][1]), widths[i] * st.s, 0, 7);
      ctx.fill();
    }
  };
  const skinAcross = (x: number, half: number) => {
    const g = ctx.createLinearGradient(X(x - half), 0, X(x + half), 0);
    g.addColorStop(0, skin.shade);
    g.addColorStop(0.35, skin.base);
    g.addColorStop(0.7, skin.light);
    g.addColorStop(1, skin.base);
    return g;
  };

  // Bare legs and body, where nothing covers them
  if (!o.bottom) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = skinAcross(side * legX, 8);
      limb([[side * b.waist * 0.55, b.crotchY + 6], [side * legX, b.height * 0.29], [side * legX, 7]], [8 * b.limb, 5.6 * b.limb, 3.6]);
    }
    ctx.fillStyle = "#d8d0c4";
    const p = new Path2D();
    p.moveTo(X(-b.waist), Y(b.waistY));
    p.lineTo(X(b.waist), Y(b.waistY));
    p.lineTo(X(b.waist * 1.12), Y(b.crotchY - 5));
    p.lineTo(X(1.2), Y(b.crotchY - 5));
    p.lineTo(X(0), Y(b.crotchY));
    p.lineTo(X(-1.2), Y(b.crotchY - 5));
    p.lineTo(X(-b.waist * 1.12), Y(b.crotchY - 5));
    p.closePath();
    ctx.fill(p);
  }
  // Ankles, so a gap between hem and shoe shows skin and not background
  for (const side of o.bottom ? [-1, 1] : []) {
    ctx.fillStyle = skinAcross(side * legX, 4);
    limb([[side * legX, b.hemY + 12], [side * legX, 5], [side * (legX + 3.5), 2.6]], [3.6, 3.5, 2.8]);
  }

  // Shoes, turned out a little like someone standing at ease
  if (o.footwear) {
    const { img } = o.footwear;
    const len = 20.5 * Math.sqrt(b.height / 175);
    const hgt = (len * img.naturalHeight) / img.naturalWidth;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(X(side * legX), Y(0));
      ctx.scale(side, 1);
      ctx.drawImage(img, -len * 0.33 * st.s, -hgt * st.s, len * st.s, hgt * st.s);
      ctx.restore();
    }
  } else {
    for (const side of [-1, 1]) {
      ctx.fillStyle = skinAcross(side * (legX + 5), 9);
      limb([[side * legX, 3.4], [side * (legX + 9), 2]], [3.4, 2]);
    }
  }

  const tucked = !!o.layer && o.top?.garment.kind !== "kurta";

  // Neck and shoulders of an undressed figure (a vest), so an empty dressing room still looks finished
  if (!upper) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = skin.base;
      arm(side, b.shoulder - 5.2, b.collarY - 12.5, 5.4);
      ctx.fillStyle = skin.base;
      limb([[side * b.neck, b.collarY - 5], [side * (b.shoulder - 5.6), b.collarY - 11.4]], [4, 5]);
    }
    ctx.fillStyle = "#e9e3d8";
    const p = new Path2D();
    p.moveTo(X(-b.shoulder * 0.6), Y(b.collarY - 5.2));
    p.quadraticCurveTo(X(0), Y(b.collarY - 23), X(b.shoulder * 0.6), Y(b.collarY - 5.2));
    p.lineTo(X(b.shoulder * 0.7), Y(b.collarY - 6.2));
    p.quadraticCurveTo(X(b.shoulder * 0.66), Y(b.collarY - 22), X(b.shoulder * 0.76 * b.atMiddle), Y(b.collarY - 30));
    p.lineTo(X(b.waist * 1.04), Y(b.waistY - 5));
    p.lineTo(X(-b.waist * 1.04), Y(b.waistY - 5));
    p.lineTo(X(-b.shoulder * 0.76 * b.atMiddle), Y(b.collarY - 30));
    p.quadraticCurveTo(X(-b.shoulder * 0.66), Y(b.collarY - 22), X(-b.shoulder * 0.7), Y(b.collarY - 6.2));
    p.closePath();
    ctx.fill(p);
  }

  /** A relaxed arm from `y` down to the hand. */
  function arm(side: number, x: number, y: number, w: number) {
    const wx = side * (Math.max(x, b.shoulder * 0.98) + 1.5);
    limb([[side * x, y], [side * (x + (Math.abs(wx) - x) * 0.7), (y + b.wristY) / 2 + 2], [wx, b.wristY]], [w * b.limb, 4.1 * b.limb, 2.9 * Math.sqrt(b.limb)]);
    hand(side, Math.abs(wx), b.wristY);
  }
  function hand(side: number, x: number, y: number) {
    const k = (b.height / 175) * st.s;
    ctx.save();
    ctx.translate(X(side * x), Y(y));
    ctx.scale(side * k * 0.92, k * 0.92);
    ctx.rotate(0.05);
    ctx.fillStyle = skin.base;
    // Palm, then four relaxed fingers of different lengths
    ctx.fill(new Path2D("M-2.7 -1.5 C-3.1 2 -3.6 4.6 -3.4 8 L-3.2 10.4 L2.9 10 C3.3 7 3.1 4 2.6 -1.5 Z"));
    ctx.strokeStyle = skin.base;
    ctx.lineCap = "round";
    for (const [a, z, d, t] of [[-2.35, -1.75, 15.2, 1.75], [-0.75, -0.45, 16.6, 1.8], [0.8, 0.75, 16.1, 1.75], [2.2, 1.75, 13.9, 1.55]]) {
      ctx.lineWidth = t;
      ctx.stroke(new Path2D(`M${a} 9.4 Q${a - 0.15} 12.4 ${z} ${d}`));
    }
    ctx.fillStyle = skin.shade; // thumb side, turned to the body
    ctx.globalAlpha = 0.55;
    ctx.fill(new Path2D("M-3 3 C-4.7 5 -4.9 8 -4.1 10.6 C-3.4 11.6 -2.7 10.4 -2.7 8.4 Z"));
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 0.26;
    ctx.strokeStyle = skin.shade;
    for (const [a, d] of [[-1.5, 14.8], [0.05, 15.6], [1.5, 13.8]]) ctx.stroke(new Path2D(`M${a} 9.6 Q${a - 0.05} 12 ${a + 0.25} ${d}`));
    ctx.restore();
  }

  if (o.bottom && !tucked) put(wear(o.bottom, legFit!, st), 0.12);

  // Hands first, so cuffs sit over the wrists
  if (upper && upper.garment.hands !== false) {
    const src = o.layer ?? o.top!;
    const fit = o.layer ? layerFit! : topFit!;
    const { x, y } = src.garment.cuff!;
    const cy = fit.y(y), cx = Math.abs(fit.x(x, y));
    for (const side of [-1, 1]) {
      ctx.fillStyle = skinAcross(side * cx, 4);
      if (src.garment.kind === "polo") arm(side, cx - 1.5, cy + 6, 4.6);
      else {
        const wy = Math.min(cy - 1, b.wristY + 3);
        limb([[side * (cx - 0.8), cy + 4], [side * (cx - 0.4), wy]], [3.3 * b.limb, 2.8 * Math.sqrt(b.limb)]);
        hand(side, cx - 0.4, wy + 0.5);
      }
    }
  }

  // Back of the collar, then the neck, then the front of the garment
  if (o.top) {
    put(wear(o.top, topFit!, st, { opening: "only" }));
  } else if (o.layer) put(wear(o.layer, layerFit!, st, { opening: "only" }));

  drawHead(ctx, st, b, look, upper ? openingPath(upper.garment, (o.top ? topFit : layerFit)!, st) : null);

  if (o.top) {
    if (tucked) {
      put(wear(o.top, topFit!, st, { opening: "erase", under: { half: b.shoulder * 0.33, until: b.waistY - 3, rest: false } }));
      if (o.bottom) put(wear(o.bottom, legFit!, st), 0.12);
    } else put(wear(o.top, topFit!, st, { opening: "erase", ...(o.layer ? { under: { half: b.shoulder * 0.33, until: layerFit!.bottom + 5, rest: true } } : {}) }), 0.26);
  } else if (tucked && o.bottom) put(wear(o.bottom, legFit!, st), 0.12);
  if (o.layer) put(wear(o.layer, layerFit!, st, { opening: "erase" }), 0.3);
  ctx.restore();
}

function drawHead(ctx: Ctx, st: Stage, b: Body, look: AvatarLook, collar: Path2D | null) {
  const X = (cm: number) => st.cx + cm * st.s;
  const Y = (cm: number) => st.floor - cm * st.s;
  const { skin, neck, headW: w, chinY } = b;
  const crown = b.height;
  const H = crown - chinY; // chin to crown
  const at = (k: number) => Y(chinY + H * k);

  // Neck, flaring into the shoulders. Inside a collar it is clipped to the opening.
  const neckShape = new Path2D();
  neckShape.moveTo(X(-neck), at(0.3));
  neckShape.lineTo(X(-neck), Y(b.collarY + 0.5));
  neckShape.quadraticCurveTo(X(-neck * 1.05), Y(b.collarY - 4), X(-b.shoulder * 0.8), Y(b.collarY - 9));
  neckShape.lineTo(X(-b.shoulder * 0.62), Y(b.collarY - 22));
  neckShape.lineTo(X(b.shoulder * 0.62), Y(b.collarY - 22));
  neckShape.lineTo(X(b.shoulder * 0.8), Y(b.collarY - 9));
  neckShape.quadraticCurveTo(X(neck * 1.05), Y(b.collarY - 4), X(neck), Y(b.collarY + 0.5));
  neckShape.lineTo(X(neck), at(0.3));
  neckShape.closePath();
  const g = ctx.createLinearGradient(X(-neck), 0, X(neck), 0);
  g.addColorStop(0, skin.base);
  g.addColorStop(1, skin.base);

  // Long hair falls behind the neck
  if (look.hair === "long") {
    ctx.fillStyle = HAIR_COLOUR.base;
    const p = new Path2D();
    p.moveTo(X(-w * 1.12), at(0.62));
    p.bezierCurveTo(X(-w * 1.5), at(0.1), X(-w * 1.45), at(-0.35), X(-w * 0.95), at(-0.52));
    p.lineTo(X(w * 0.95), at(-0.52));
    p.bezierCurveTo(X(w * 1.45), at(-0.35), X(w * 1.5), at(0.1), X(w * 1.12), at(0.62));
    p.closePath();
    ctx.fill(p);
  }
  if (look.hair === "bun") {
    ctx.fillStyle = HAIR_COLOUR.base;
    ctx.beginPath();
    ctx.ellipse(X(0), at(1.09), w * 0.52 * st.s, H * 0.12 * st.s, 0, 0, 7);
    ctx.fill();
  }

  const neckline = new Path2D();
  if (collar) neckline.addPath(collar);
  else {
    neckline.moveTo(X(-b.shoulder * 0.6), Y(b.collarY - 5.2));
    neckline.quadraticCurveTo(X(0), Y(b.collarY - 23), X(b.shoulder * 0.6), Y(b.collarY - 5.2));
    neckline.closePath();
  }
  const above = new Path2D();
  above.rect(0, 0, st.w, Y(collar ? b.collarY : b.collarY - 5.4) + 1);
  // Two passes, not one combined path: overlapping areas would cancel out and leave a line across the neck.
  for (const area of [above, neckline]) {
    ctx.save();
    ctx.clip(area);
    ctx.fillStyle = g;
    ctx.fill(neckShape);
    ctx.restore();
  }
  ctx.save();
  // Shadow of the jaw on the neck
  const j = ctx.createLinearGradient(0, at(0.02), 0, at(-0.2));
  j.addColorStop(0, "rgba(40,22,12,0.34)");
  j.addColorStop(1, "rgba(40,22,12,0)");
  ctx.fillStyle = j;
  ctx.clip(neckShape);
  ctx.fillRect(X(-neck), at(0.06), neck * 2 * st.s, H * 0.27 * st.s);
  ctx.restore();

  // Ears
  ctx.fillStyle = skin.shade;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(X(side * w * 1.0), at(0.47), w * 0.17 * st.s, H * 0.095 * st.s, side * -0.12, 0, 7);
    ctx.fill();
  }
  // Face
  const face = new Path2D();
  face.moveTo(X(0), at(0));
  face.bezierCurveTo(X(w * 0.42), at(0), X(w * 0.82), at(0.13), X(w * 0.93), at(0.34));
  face.bezierCurveTo(X(w * 1.08), at(0.62), X(w * 0.98), at(0.97), X(0), at(0.97));
  face.bezierCurveTo(X(-w * 0.98), at(0.97), X(-w * 1.08), at(0.62), X(-w * 0.93), at(0.34));
  face.bezierCurveTo(X(-w * 0.82), at(0.13), X(-w * 0.42), at(0), X(0), at(0));
  const f = ctx.createLinearGradient(X(-w), 0, X(w), 0);
  f.addColorStop(0, skin.shade);
  f.addColorStop(0.32, skin.base);
  f.addColorStop(0.68, skin.light);
  f.addColorStop(1, skin.base);
  ctx.fillStyle = f;
  ctx.fill(face);

  // Only a hint of a nose and brow: this is a figure, not a portrait
  ctx.save();
  ctx.clip(face);
  ctx.strokeStyle = skin.shade;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 0.42 * st.s;
  ctx.stroke(new Path2D(`M${X(-w * 0.1)} ${at(0.52)} Q${X(-w * 0.16)} ${at(0.36)} ${X(-w * 0.13)} ${at(0.32)} Q${X(0)} ${at(0.285)} ${X(w * 0.12)} ${at(0.325)}`));
  ctx.globalAlpha = 1;

  if (look.beard !== "none") {
    const p = new Path2D();
    p.moveTo(X(-w * 1.1), at(0.5));
    p.quadraticCurveTo(X(-w * 0.78), at(0.3), X(-w * 0.46), at(0.27));
    p.quadraticCurveTo(X(0), at(0.31), X(w * 0.46), at(0.27));
    p.quadraticCurveTo(X(w * 0.78), at(0.3), X(w * 1.1), at(0.5));
    p.lineTo(X(w * 1.2), at(-0.1));
    p.lineTo(X(-w * 1.2), at(-0.1));
    p.closePath();
    ctx.fillStyle = HAIR_COLOUR.base;
    ctx.globalAlpha = look.beard === "full" ? 0.93 : 0.3;
    ctx.fill(p);
    // mouth
    ctx.globalAlpha = look.beard === "full" ? 1 : 0;
    ctx.fillStyle = skin.shade;
    ctx.beginPath();
    ctx.ellipse(X(0), at(0.175), w * 0.24 * st.s, H * 0.018 * st.s, 0, 0, 7);
    ctx.fill();
  }
  ctx.restore();

  // Hair
  if (look.hair !== "none") {
    const v = { short: [0.74, 0.5, 1.035], crop: [0.79, 0.58, 1.012], wavy: [0.7, 0.44, 1.065], long: [0.76, 0.3, 1.03], bun: [0.8, 0.52, 1.015], none: [0, 0, 0] }[look.hair];
    const [line, side, crownAt] = v;
    const p = new Path2D();
    p.moveTo(X(-w * 1.03), at(side));
    p.bezierCurveTo(X(-w * 1.22), at(0.86), X(-w * 0.72), at(crownAt + 0.015), X(0), at(crownAt));
    p.bezierCurveTo(X(w * 0.72), at(crownAt + 0.015), X(w * 1.22), at(0.86), X(w * 1.03), at(side));
    if (look.hair === "long" || look.hair === "bun") {
      // centre parting
      p.bezierCurveTo(X(w * 0.92), at(0.7), X(w * 0.5), at(0.82), X(0), at(0.9));
      p.bezierCurveTo(X(-w * 0.5), at(0.82), X(-w * 0.92), at(0.7), X(-w * 1.03), at(side));
    } else {
      p.lineTo(X(w * 0.9), at(side + 0.04));
      p.quadraticCurveTo(X(w * 0.9), at(line - 0.04), X(w * 0.72), at(line));
      p.quadraticCurveTo(X(w * 0.1), at(line + 0.09), X(-w * 0.55), at(line + 0.02));
      p.quadraticCurveTo(X(-w * 0.86), at(line - 0.02), X(-w * 0.9), at(side + 0.04));
    }
    p.closePath();
    const h = ctx.createLinearGradient(X(-w), at(1), X(w), at(0.6));
    h.addColorStop(0, HAIR_COLOUR.base);
    h.addColorStop(0.62, HAIR_COLOUR.light);
    h.addColorStop(1, HAIR_COLOUR.base);
    ctx.fillStyle = h;
    ctx.fill(p);
  }
}
