/* eslint-disable @typescript-eslint/no-require-imports */
// Turns catalogue photos into transparent garments the avatar can wear, and measures where each one's collar, cuffs and legs are.
// Masks come from scripts/lift-garments.swift. Output: public/images/avatar/<id>-<hash>.webp and data/avatar-garments.json.
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PHOTOS = "assets/source-images-4x", MASKS = "assets/avatar-masks", OUT = "public/images/avatar";
// Both demo merchants' product tables: source photo, product ID, kind of garment.
const rows = ["scripts/build-catalogue.cjs", "scripts/build-tansen-row.cjs"].flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/\["([a-z0-9_]+)", "([A-Z]{2}-([A-Z]+)-\d+)"/g)]).map((m) => ({ src: m[1], id: m[2], group: m[3] }));

// Where the neck (or the shirt under a blazer) shows. x from the centre line, y from the top, both as a share of garment height.
const cells = (c, pts) => pts.map(([x, y]) => [x * c, y * c]);
const OPENING = {
  shirt: cells(0.04, [[-2.25, -0.5], [-2.25, 1], [-1.45, 3.2], [0, 4.7], [1.5, 3.2], [2.25, 1], [2.25, -0.5]]),
  polo: cells(0.04, [[-3, -0.5], [-2.85, 1.5], [-1.5, 4], [0, 4.85], [1.5, 4], [2.85, 1.5], [3, -0.5]]),
  kurta: cells(0.03, [[-2.5, -1], [-2.45, 0.9], [-1.6, 2.1], [-0.15, 3], [0.15, 3], [1.6, 2.1], [2.45, 0.9], [2.5, -1]]),
  blazer: cells(0.08, [[-1.1, -0.3], [-1.12, 0.9], [-0.6, 3.9], [0.05, 6.9], [0.68, 3.9], [1.15, 0.9], [1.1, -0.3]]),
  bandhgala: cells(0.08, [[-0.95, -0.3], [-0.9, 0.6], [-0.35, 1.45], [0, 1.65], [0.35, 1.45], [0.9, 0.6], [0.95, -0.3]]),
};
// Small per-photo corrections, found by looking. dy moves the opening (photos cropped at the collar); mirror copies the good left sleeve over a damaged right one.
const FIX = {
  kurta_18: { dy: -0.006 }, kurta_19: { dy: -0.02 }, kurta_20: { dy: -0.003 }, kurta_21: { dy: -0.032 }, kurta_24: { dy: -0.03 },
  blazer_02: { stretch: 1.07 }, blazer_10: { stretch: 0.74 },
  grid2_shirt_23: { mirrorBeyond: 0.31 },
  grid2_shirt_13: { cuff: { x: 0.356, y: 0.795, w: 0.17 } },
  kurta_23: { dy: -0.058, cuff: { x: 0.3, y: 0.66, w: 0.12 }, hands: false }, // one hand is in the pocket, the other under the stole
};

/**
 * The subject lifter cuts out pale motifs that match the backdrop, which leaves pinholes in the cloth. Fill those from the photo.
 * The space between an arm and the trunk is a real gap: it lies further out, and below the armhole.
 */
function fillHoles(px, w, h) {
  const seen = new Uint8Array(w * h), clear = (i) => px[i * 4 + 3] <= 127;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !clear(s)) continue;
    const hole = [s]; seen[s] = 1;
    let edge = false, x0 = w, x1 = 0, y1 = 0;
    for (let k = 0; k < hole.length; k++) {
      const x = hole[k] % w, y = (hole[k] / w) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      if (!x || !y || x === w - 1 || y === h - 1) { edge = true; continue; }
      for (const t of [hole[k] - 1, hole[k] + 1, hole[k] - w, hole[k] + w]) if (!seen[t] && clear(t)) { seen[t] = 1; hole.push(t); }
    }
    const mid = (x0 + x1) / 2 / w;
    if (edge || hole.length > w * h * 0.002 || !((mid > 0.28 && mid < 0.72) || y1 < h * 0.36)) continue;
    for (const i of hole) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) px[(i + dy * w + dx) * 4 + 3] = 255; // and the soft rim around it
  }
}

async function garment({ src, id, group }) {
  const photo = path.join(PHOTOS, `${src}.png`);
  const { width: W, height: H } = await sharp(photo).metadata();
  const rgb = await sharp(photo).removeAlpha().raw().toBuffer();
  const a = await sharp(path.join(MASKS, `${src}.png`)).resize(W, H).extractChannel(0).raw().toBuffer();
  const run = (y) => { let l = -1, r = -1; for (let x = 0; x < W; x++) if (a[y * W + x] > 127) { if (l < 0) l = x; r = x; } return [l, r]; };
  let top = 0; while (run(top)[0] < 0) top++;
  let bottom = H - 1; while (run(bottom)[0] < 0) bottom--;
  const h = bottom - top + 1;
  const shoe = group === "FW";
  const [cl, cr] = run(top + Math.round(h * 0.02));
  let [left, right] = [W, 0];
  for (let y = top; y <= bottom; y++) { const [l, r] = run(y); if (l >= 0) { left = Math.min(left, l); right = Math.max(right, r); } }
  const cx = shoe ? (left + right) / 2 : (cl + cr) / 2;
  const fix = FIX[src] ?? {};

  // A canvas that is symmetric around the centre line, so a sleeve clipped by the photo's edge has room to be completed.
  const half = shoe ? Math.ceil((right - left) / 2) + 2 : Math.ceil(Math.max(cx - left, right - cx)) + 2;
  const w = half * 2;
  const px = Buffer.alloc(w * h * 4);
  const clipR = right >= W - 3 && !shoe, clipL = left <= 2 && !shoe;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = x - half;
      let sx = Math.round(cx + d);
      const beyond = fix.mirrorBeyond && d > fix.mirrorBeyond * h;
      if ((d > 0 && clipR && sx > W - 6) || beyond || (d < 0 && clipL && sx < 5)) sx = Math.round(cx - d);
      if (sx < 0 || sx >= W) continue;
      const s = ((y + top) * W + sx), o = (y * w + x) * 4;
      px[o] = rgb[s * 3]; px[o + 1] = rgb[s * 3 + 1]; px[o + 2] = rgb[s * 3 + 2];
      // Pull the edge in slightly: the outermost pixels still carry the photo's pale backdrop.
      px[o + 3] = Math.max(0, Math.min(255, Math.round((a[s] - 70) * 1.5)));
    }

  if (!shoe) fillHoles(px, w, h);
  const solid = (x, y) => px[(y * w + x) * 4 + 3] > 127;
  const runs = (y) => { const out = []; let s = -1; for (let x = 0; x <= w; x++) { const on = x < w && solid(x, y); if (on && s < 0) s = x; if (!on && s >= 0) { if (x - s > 4) out.push([s, x - 1]); s = -1; } } return out; };
  const n = (v) => Math.round((v / h) * 1000) / 1000;
  const info = { id, kind: { SH: "shirt", PO: "polo", KU: "kurta", TR: "trousers", JN: "trousers", PY: "trousers", FW: "shoe", BZ: "blazer", JK: "blazer", LY: "shirt" }[group], aspect: Math.round((w / h) * 1000) / 1000 };
  if (id === "UT-BZ-08") info.kind = "bandhgala";
  if (["UT-FW-09", "UT-FW-10"].includes(id)) info.open = true; // sandals: the foot shows

  if (OPENING[info.kind]) {
    info.opening = OPENING[info.kind].map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round((y * (fix.stretch ?? 1) + (fix.dy ?? 0)) * 1000) / 1000]);
    const shoulder = runs(Math.round(h * 0.18));
    info.shoulder = n((shoulder.at(-1)[1] - shoulder[0][0]) / 2);
    // Sleeves: the last row where the arm is a separate strip, and the strip's middle there.
    const cuff = (side) => {
      for (let y = h - 1; y > h * 0.3; y--) {
        const r = runs(y); if (r.length < 2) continue;
        const strip = side < 0 ? r[0] : r.at(-1);
        const mid = (strip[0] + strip[1]) / 2 - half;
        if (Math.sign(mid) !== side || Math.abs(mid) < h * 0.2 || strip[1] - strip[0] < h * 0.03) continue;
        const up = Math.max(0, y - Math.round(h * 0.05)), above = runs(up), s2 = side < 0 ? above[0] : above.at(-1);
        return { x: n((s2[0] + s2[1]) / 2 - half), y: n(y), w: n(s2[1] - s2[0]) };
      }
      return null;
    };
    const [L, R] = [cuff(-1), cuff(1)];
    // Both arms hang the same way; if one side can't be read, use the other.
    info.cuff = L && R && Math.abs(L.y - R.y) < 0.06 ? { x: Math.round(((R.x - L.x) / 2) * 1000) / 1000, y: Math.max(L.y, R.y), w: Math.max(L.w, R.w) } : { ...(L ?? R), x: Math.abs((L ?? R).x) };
  }
  if (info.kind === "polo") info.cuff = { x: n(info.shoulder * h * 1.1), y: id === "UT-PO-03" ? 0.58 : 0.53, w: 0.19 }; // short sleeves end mid-arm
  if (fix.cuff) info.cuff = fix.cuff;
  if (fix.hands === false) info.hands = false;
  if (info.kind === "trousers") {
    const waist = runs(Math.round(h * 0.02));
    info.waist = n((waist.at(-1)[1] - waist[0][0]) / 2);
    let fork = 0.4; for (let y = Math.round(h * 0.2); y < h; y++) if (runs(y).length >= 2) { fork = n(y); break; }
    const hem = runs(h - 4); const leg = hem.at(-1);
    info.fork = fork; info.leg = { x: n((leg[0] + leg[1]) / 2 - half), w: n(leg[1] - leg[0]) };
  }

  const img = sharp(px, { raw: { width: w, height: h, channels: 4 } });
  const buf = await (shoe ? img.resize({ width: 420 }) : img.resize({ height: 800 })).webp({ quality: 86, alphaQuality: 92 }).toBuffer();
  info.src = `/images/avatar/${id.toLowerCase()}-${crypto.createHash("sha1").update(buf).digest("hex").slice(0, 8)}.webp`;
  fs.writeFileSync(path.join("public", info.src), buf);
  return info;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f));
  const all = [];
  for (let i = 0; i < rows.length; i += 8) all.push(...(await Promise.all(rows.slice(i, i + 8).map(garment))));
  const byId = Object.fromEntries(all.map(({ id, ...g }) => [id, g]));
  fs.writeFileSync("data/avatar-garments.json", JSON.stringify(byId).replace(/("[A-Z]{2}-[A-Z]{2}-)/g, "\n$1").replace(/}$/, "\n}\n"));
  console.log(`${all.length} garments ready for the avatar`);
})();
