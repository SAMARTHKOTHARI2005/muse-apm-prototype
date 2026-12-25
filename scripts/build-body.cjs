/* eslint-disable @typescript-eslint/no-require-imports */
// Builds the figure's body from MakeHuman's CC0 human (scripts/get-body-source.sh fetches it).
// For a man and a woman: one average shape plus how it changes when thin and when heavy, already standing naturally.
// Output: public/figure/{man,woman}.bin, public/figure/mesh.bin and data/figure-mesh.json, which says how to read them.
const fs = require("fs");
const path = require("path");
const SRC = "assets/body-source", OUT = "public/figure";
const read = (f) => fs.readFileSync(path.join(SRC, f), "utf8");

// ---- The base mesh ----
const obj = read("base.obj").split("\n");
const base = [], faces = {};
let group = "";
for (const line of obj) {
  const t = line.split(" ");
  if (t[0] === "v") base.push([+t[1], +t[2], +t[3]]);
  else if (t[0] === "g") group = t[1];
  else if (t[0] === "f") (faces[group] ??= []).push(t.slice(1).filter(Boolean).map((s) => parseInt(s) - 1));
}
const target = (f) => read(f + ".target").split("\n").filter((l) => /^\d/.test(l)).map((l) => l.trim().split(/\s+/).map(Number));
const add = (V, f, w) => { for (const [i, x, y, z] of target(f)) { V[i][0] += x * w; V[i][1] += y * w; V[i][2] += z * w; } return V; };

const skel = JSON.parse(read("default.mhskel"));
const weights = JSON.parse(read("default_weights.mhw")).weights;

const J = ["upperarm01.L____head", "lowerarm01.L____head", "wrist.L____head", "neck01____head", "head____head", "head____tail", "eye.L____head", "eye.L____tail", "upperleg01.L____head", "lowerleg01.L____head", "foot.L____head", "jaw____tail", "spine05____head", "pelvis.L____tail", "oris05____tail", "special04____head"];

// ---- Small vector helpers ----
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const len = (a) => Math.hypot(...a);
const unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mul = (A, B) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => A[r][0] * B[0][c] + A[r][1] * B[1][c] + A[r][2] * B[2][c]));
const app = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const spin = (axis, deg) => {
  const [x, y, z] = unit(axis), a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
};

/** Lowers the arms, relaxes the hands, turns the feet to point ahead. Works out joint positions from the shape itself. */
function pose(V) {
  const at = (j) => { const ids = skel.joints[j]; return ids.reduce((s, i) => plus(s, V[i]), [0, 0, 0]).map((x) => x / ids.length); };
  const world = {}; // bone -> { R, head: where its head ends up, from: where it started }
  const turn = {};
  for (const s of ["L", "R"]) {
    const k = s === "L" ? 1 : -1;
    const sh = at(`upperarm01.${s}____head`), el = at(`lowerarm01.${s}____head`), wr = at(`wrist.${s}____head`);
    const arm = sub(el, sh);
    // Upper arm to about 7 degrees off the body, seen from the front; forearm a touch more forward.
    const now = (Math.atan2(k * arm[0], -arm[1]) * 180) / Math.PI;
    turn[`clavicle.${s}`] = spin([0, 0, 1], -k * 3);
    turn[`upperarm01.${s}`] = mul(spin([1, 0, 0], 3), spin([0, 0, 1], -k * (now - 3 - 7)));
    const fore = sub(wr, el);
    const bent = (Math.acos(arm.reduce((a, x, i) => a + x * fore[i], 0) / (len(arm) * len(fore))) * 180) / Math.PI;
    turn[`lowerarm01.${s}`] = spin(cross(arm, fore), 15 - bent); // a soft elbow, hands by the thighs
    turn[`lowerarm02.${s}`] = spin(fore, k * 22);
    turn[`wrist.${s}`] = spin(fore, k * 24);
    // Fingers together and softly curled, as they hang when nobody is thinking about them.
    const aim = (f, j) => unit(sub(at(`finger${f}-${j}.${s}____tail`), at(`finger${f}-${j}.${s}____head`)));
    const across = sub(at(`finger2-1.${s}____head`), at(`finger5-1.${s}____head`)), mid = aim(3, 1);
    for (let f = 2; f <= 5; f++) for (let j = 1; j <= 3; j++) {
      const curl = spin(across, -k * (j === 1 ? 7 + f * 2 : 13)), own = aim(f, 1);
      const apart = (Math.acos(Math.min(1, own.reduce((t, x, i) => t + x * mid[i], 0))) * 180) / Math.PI;
      turn[`finger${f}-${j}.${s}`] = j === 1 && f !== 3 ? mul(curl, spin(cross(own, mid), apart * 0.75)) : curl;
    }
    const thumb = aim(1, 2);
    turn[`finger1-1.${s}`] = spin(cross(thumb, mid), 20);
    const heel = at(`foot.${s}____head`), toe = at(`foot.${s}____tail`);
    const out = (Math.atan2(toe[0] - heel[0], toe[2] - heel[2]) * 180) / Math.PI;
    turn[`upperleg01.${s}`] = spin([0, 0, 1], -k * 3.6); // feet a little closer together
    turn[`lowerleg01.${s}`] = spin([0, 1, 0], -out * 0.4);
    turn[`foot.${s}`] = mul(spin([0, 0, 1], k * 3.6), spin([0, 1, 0], -out * 0.6 + k * 3));
  }
  const solve = (b) => {
    if (world[b]) return world[b];
    const bone = skel.bones[b], from = at(bone.head);
    const p = bone.parent ? solve(bone.parent) : { R: I, from: [0, 0, 0], head: [0, 0, 0] };
    const head = plus(p.head, app(p.R, sub(from, p.from)));
    // Turns are given in the standing body's own axes, so undo nothing: apply on top of the parent's.
    return (world[b] = { R: turn[b] ? mul(p.R, turn[b]) : p.R, from, head });
  };
  const out = V.map(() => [0, 0, 0]), sum = new Float64Array(V.length);
  for (const [b, list] of Object.entries(weights)) {
    if (!skel.bones[b]) continue;
    const w = solve(b);
    for (const [i, x] of list) { const v = plus(w.head, app(w.R, sub(V[i], w.from))); for (let k = 0; k < 3; k++) out[i][k] += v[k] * x; sum[i] += x; }
  }
  const joints = {};
  for (const j of J) { const [b] = j.split("____"), w = solve(b); joints[j] = plus(w.head, app(w.R, sub(at(j), w.from))); }
  return { V: out.map((v, i) => (sum[i] > 0.01 ? v.map((x) => x / sum[i]) : V[i])), joints };
}

// ---- Which vertices we keep ----
const TRI = [];
const keepFace = (f, mat) => { TRI.push([f[0], f[1], f[2], mat]); if (f.length > 3) TRI.push([f[0], f[2], f[3], mat]); };
faces.body.forEach((f) => keepFace(f, 0));
const LASH = ["helper-l-eyelashes-1", "helper-l-eyelashes-2", "helper-r-eyelashes-1", "helper-r-eyelashes-2"];
LASH.forEach((g) => faces[g].forEach((f) => keepFace(f, 1)));
const used = [...new Set(TRI.flatMap((t) => t.slice(0, 3)))].sort((a, b) => a - b);
const idx = new Map(used.map((v, i) => [v, i]));

const boneOf = new Array(base.length).fill(""), best = new Float64Array(base.length);
for (const [b, list] of Object.entries(weights)) for (const [i, w] of list) if (w > best[i]) { best[i] = w; boneOf[i] = b; }
const PART = (b) => {
  if (/^(wrist|metacarpal|finger)/.test(b)) return /L$/.test(b) ? 1 : 2;
  if (/^(upperarm|lowerarm)/.test(b)) return /L$/.test(b) ? 3 : 4;
  if (/^(foot|toe)/.test(b)) return 5;
  if (/^(upperleg|lowerleg)/.test(b)) return /L$/.test(b) ? 6 : 7;
  if (/^neck/.test(b)) return 8;
  if (/^(head|jaw|special|levator|oculi|orbicularis|oris|risorius|temporalis|tongue|eye)/.test(b)) return 9;
  return 0;
};

const LIFT = 10; // MakeHuman works in decimetres
function shape(sex, extra) {
  let V = base.map((v) => [...v]);
  // An even mix of the model's three origins, leaning towards South Asian features.
  for (const [o, w] of [["caucasian", 0.52], ["asian", 0.24], ["african", 0.24]]) add(V, `${o}-${sex}-young`, w);
  for (const [f, w] of extra) add(V, `universal-${sex}-young-${f}`, w);
  const posed = pose(V);
  V = posed.V;
  // The model's resting mouth turns down. Lift the corners a little so the face looks at ease.
  const m = posed.joints["oris05____tail"];
  for (const i of used) for (const k of [1, -1]) {
    const d = Math.hypot(V[i][0] - m[0] - k * 0.25, (V[i][1] - m[1]) * 1.2, (V[i][2] - m[2] + 0.12) * 0.7);
    const w = Math.exp(-((d / 0.13) ** 2));
    V[i][1] += w * 0.034;
    V[i][0] += k * w * 0.01;
  }
  const floor = Math.min(...used.map((i) => V[i][1]));
  const cm = ([x, y, z]) => [x * LIFT, (y - floor) * LIFT, z * LIFT];
  return { V: V.map(cm), joints: Object.fromEntries(Object.entries(posed.joints).map(([j, v]) => [j, cm(v)])) };
}

const meta = { count: used.length, scale: 0.006, sexes: {} };
fs.mkdirSync(OUT, { recursive: true });

for (const [name, sex, tone] of [["man", "male", 0.3], ["woman", "female", 0.1]]) {
  const mid = shape(sex, [["maxmuscle-averageweight", tone]]);
  const thin = shape(sex, [["minmuscle-minweight", 0.4], ["averagemuscle-minweight", 0.6]]);
  const heavy = shape(sex, [["minmuscle-maxweight", 0.6], ["maxmuscle-maxweight", 0.4]]);
  // Same height for all three, so weight only ever changes girth.
  const tall = (s) => Math.max(...used.map((i) => s.V[i][1]));
  const H = tall(mid);
  for (const s of [thin, heavy]) {
    const k = H / tall(s), grow = (v) => v.map((x) => x * k);
    s.V = s.V.map(grow);
    s.joints = Object.fromEntries(Object.entries(s.joints).map(([j, v]) => [j, grow(v)]));
  }
  // Each shape's own BMI, from its volume (a body is about as dense as water), so a shopper's weight picks the right mix.
  const bmi = (s) => {
    let v = 0;
    for (const [a, b, c, m] of TRI) if (!m) { const [p, q, r] = [s.V[a], s.V[b], s.V[c]]; v += (p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6; }
    return +((Math.abs(v) / 1000) * 0.985 / (H / 100) ** 2).toFixed(1);
  };
  const q = new Int16Array(used.length * 9);
  used.forEach((v, i) => {
    for (let k = 0; k < 3; k++) {
      q[i * 3 + k] = Math.round(mid.V[v][k] / meta.scale);
      q[(used.length + i) * 3 + k] = Math.round((thin.V[v][k] - mid.V[v][k]) / meta.scale);
      q[(used.length * 2 + i) * 3 + k] = Math.round((heavy.V[v][k] - mid.V[v][k]) / meta.scale);
    }
  });
  fs.writeFileSync(path.join(OUT, `${name}.bin`), Buffer.from(q.buffer));
  meta.sexes[name] = { height: +H.toFixed(2), bmi: [mid, thin, heavy].map(bmi), joints: Object.fromEntries(J.map((j) => [j.replace("____", "."), [mid, thin, heavy].map((s) => s.joints[j].map((x) => +x.toFixed(2)))])) };
}

// ---- What both share: triangles, body parts, and soft contact shadow ----
const tri = new Uint16Array(TRI.flatMap((t) => t.slice(0, 3).map((v) => idx.get(v))));
const skinTris = TRI.filter((t) => t[3] === 0).length;
const part = Uint8Array.from(used, (v) => PART(boneOf[v]));
fs.writeFileSync(path.join(OUT, "mesh.bin"), Buffer.concat([Buffer.from(tri.buffer), Buffer.from(part.buffer)]));
Object.assign(meta, { triangles: TRI.length, skinTriangles: skinTris });
fs.writeFileSync("data/figure-mesh.json", JSON.stringify(meta));
console.log(meta.count, "points", meta.triangles, "triangles", Object.entries(meta.sexes).map(([k, v]) => `${k} ${v.height} cm`).join(", "));
for (const f of fs.readdirSync(OUT)) console.log(" ", f, Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + " KB");
for (const [k, v] of Object.entries(meta.sexes)) console.log(k, "BMI average, thin, heavy:", v.bmi.join(", "));
