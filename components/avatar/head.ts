// Hair, beard, eyes and the painted parts of the face. Hair is grown from the scalp as thin layers, which is what makes it read as hair.
import * as THREE from "three";
import type { AvatarLook } from "@/lib/figure";
import { normalsOf, PART, type Body } from "@/lib/figure-body";
import { DIR, K, slicer, tape } from "@/lib/figure-cloth";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
/** The same "random" numbers every time, so a face never changes between two looks. */
const dice = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

export const HAIR = "#2a1f1a";
const BROW = "#1f1612";

// ---------- Face ----------

/** The window of the face the paint covers, in centimetres on the model's own scale, from between the eyes. */
const FACE = { w: 22, up: 13, down: 15 };

/** Brows, lips, warmth in the cheeks. Painted flat and laid over the front of the face. */
export function facePaint(b: Body, look: AvatarLook, skin: { base: string; lip: string }): THREE.CanvasTexture {
  const S = 1024, c = canvas(S, S), x = c.getContext("2d")!;
  x.fillStyle = skin.base;
  x.fillRect(0, 0, S, S);
  const U = S / FACE.w, V = S / (FACE.up + FACE.down);
  const px = (cm: number) => S / 2 + cm * U, py = (cm: number) => (FACE.up - cm) * V;
  const k = b.k, eye = b.joint.eye[0] / k, mouth = (b.joint.mouth[1] - b.joint.eye[1]) / k;
  const fem = look.presentation === "feminine";
  const glow = (cx: number, cy: number, r: number, colour: string, a: number, flat = 1) => {
    x.save();
    x.translate(px(cx), py(cy));
    x.scale(1, flat * (V / U));
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r * U);
    g.addColorStop(0, colour + Math.round(a * 255).toString(16).padStart(2, "0"));
    g.addColorStop(1, colour + "00");
    x.fillStyle = g;
    x.fillRect(-r * U, -r * U, r * 2 * U, r * 2 * U);
    x.restore();
  };
  for (const s of [-1, 1]) {
    glow(s * 4.6, -3.2, 3, "#b4452f", 0.16);
    glow(s * eye, -0.1, 2, "#4a2418", 0.26, 0.6); // depth around the eyes
    glow(s * eye, -1.5, 1.6, "#5b3020", 0.12, 0.5);
  }
  glow(0, -3.6, 1.7, "#b4452f", 0.14);
  // Lips
  const lips = (dy: number, h: number, w: number, a: number, up: boolean) => {
    x.save();
    x.globalAlpha = a;
    x.fillStyle = skin.lip;
    x.filter = "blur(3px)";
    x.beginPath();
    x.moveTo(px(-w), py(mouth + dy));
    if (up) { x.quadraticCurveTo(px(-w * 0.5), py(mouth + dy + h * 0.9), px(-0.45), py(mouth + dy + h)); x.quadraticCurveTo(px(0), py(mouth + dy + h * 0.78), px(0.45), py(mouth + dy + h)); x.quadraticCurveTo(px(w * 0.5), py(mouth + dy + h * 0.9), px(w), py(mouth + dy)); }
    else { x.bezierCurveTo(px(-w * 0.6), py(mouth + dy - h), px(w * 0.6), py(mouth + dy - h), px(w), py(mouth + dy)); }
    x.closePath();
    x.fill();
    x.restore();
  };
  lips(-0.1, 0.95, 2.45, fem ? 0.9 : 0.5, true);
  lips(-0.08, 2.15, 2.35, fem ? 0.9 : 0.5, false);
  // Brows, hair by hair
  const roll = dice(7);
  x.lineCap = "round";
  for (const s of [-1, 1]) for (let i = 0; i < 420; i++) {
    const t = roll(), thick = (fem ? 0.4 : 0.66) * (1 - t * 0.62) * smooth(-0.05, 0.12, t);
    const cx = eye - 1.75 + t * 4, cy = 1.75 + Math.sin(Math.min(1, t * 1.25) * 1.9) * 0.62 - t * t * 0.55 + (roll() - 0.5) * thick;
    const l = 0.42 + roll() * 0.3;
    x.strokeStyle = BROW;
    x.globalAlpha = 0.16 + roll() * 0.34;
    x.lineWidth = 1.6 + roll() * 1.6;
    x.beginPath();
    x.moveTo(px(s * cx), py(cy));
    x.quadraticCurveTo(px(s * (cx + l * 0.5)), py(cy + 0.2 * (1 - t)), px(s * (cx + l)), py(cy + 0.16 - t * 0.34));
    x.stroke();
  }
  x.globalAlpha = 1;
  // Skin is never one flat colour
  for (let i = 0; i < 5200; i++) {
    x.fillStyle = roll() > 0.5 ? "rgba(255,220,190,0.05)" : "rgba(70,25,10,0.05)";
    x.beginPath();
    x.arc(roll() * S, roll() * S, 1 + roll() * 3.4, 0, 7);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const faceUv = (b: Body, x: number, y: number): [number, number] => {
  const v = (y - b.joint.eye[1]) / b.k;
  return [0.5 + x / b.k / FACE.w, (v + FACE.down) / (FACE.up + FACE.down)];
};

export function eyes(b: Body): THREE.Group {
  const S = 256, c = canvas(S, S), x = c.getContext("2d")!, m = S / 2;
  x.fillStyle = "#d9d0c6";
  x.fillRect(0, 0, S, S);
  const ring = (r: number, colour: string, blur = 0) => {
    x.filter = blur ? `blur(${blur}px)` : "none";
    x.fillStyle = colour;
    x.beginPath();
    x.arc(m, m, r, 0, 7);
    x.fill();
    x.filter = "none";
  };
  ring(70, "#1c100a", 3);
  ring(64, "#4b2a17", 2);
  const roll = dice(3);
  for (let i = 0; i < 150; i++) {
    const a = roll() * 7, r = 26 + roll() * 26;
    x.strokeStyle = `rgba(${150 + roll() * 50},${90 + roll() * 30},45,0.26)`;
    x.beginPath();
    x.moveTo(m + Math.cos(a) * 24, m + Math.sin(a) * 24);
    x.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
    x.stroke();
  }
  ring(28, "#080504", 1);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const r = 1.5 * b.k;
  const ball = new THREE.SphereGeometry(r, 32, 24);
  // Lay the picture over the front of the ball.
  const p = ball.attributes.position, uv = ball.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (p.getX(i) / r) * 0.52, 0.5 + (p.getY(i) / r) * 0.52);
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.12, envMapIntensity: 0.6 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(ball, material);
    e.position.set(b.joint.eye[0] * s, b.joint.eye[1], b.joint.eye[2]);
    group.add(e);
  }
  return group;
}

// ---------- Hair ----------

let strands: THREE.CanvasTexture | null = null;
/** A field of strand tips. Each layer of hair keeps only the strands long enough to reach it. */
function strandField(): THREE.CanvasTexture {
  if (strands) return strands;
  const S = 512, c = canvas(S, S), x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, S, S);
  const roll = dice(11);
  for (let i = 0; i < 42000; i++) {
    const v = Math.round(140 + roll() * 115);
    x.fillStyle = `rgb(${v},${Math.round(roll() * 255)},0)`;
    x.fillRect(Math.floor(roll() * S), Math.floor(roll() * S), 2, 2 + Math.floor(roll() * 3));
  }
  strands = new THREE.CanvasTexture(c);
  strands.wrapS = strands.wrapT = THREE.RepeatWrapping;
  strands.colorSpace = THREE.NoColorSpace;
  strands.minFilter = THREE.LinearFilter;
  return strands;
}

/** Where hair or beard grows, 0 to 1, from a direction on the head. Model scale, measured from the eyes and the ears' line. */
type Grow = (x: number, y: number, z: number, n: THREE.Vector3) => number;

function layers(b: Body, normal: Float32Array, grow: Grow, o: { length: number; layers: number; density: number; comb: (x: number, y: number, z: number) => [number, number, number]; colour: string; fade?: number }): THREE.Mesh | null {
  const k = b.k, eye = b.joint.eye, head = b.joint.head;
  const n = b.part.length, mask = new Float32Array(n), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (b.part[i] !== PART.head && b.part[i] !== PART.neck) continue;
    v.fromArray(normal, i * 3);
    mask[i] = grow(b.position[i * 3] / k, (b.position[i * 3 + 1] - eye[1]) / k, (b.position[i * 3 + 2] - head[2]) / k, v);
  }
  const tris: number[] = [];
  for (let t = 0; t < b.skinTriangles * 3; t += 3) {
    const [p, q, r] = [b.triangles[t], b.triangles[t + 1], b.triangles[t + 2]];
    if (mask[p] + mask[q] + mask[r] > 0.02) tris.push(p, q, r);
  }
  if (!tris.length) return null;
  const used = [...new Set(tris)], to = new Map(used.map((a, i) => [a, i]));
  const m = used.length, L = o.layers;
  const position = new Float32Array(m * L * 3), norm = new Float32Array(m * L * 3), root = new Float32Array(m * L * 3), info = new Float32Array(m * L * 2), index: number[] = [];
  for (let l = 0; l < L; l++) {
    const h = (l + 0.4) / L;
    used.forEach((i, j) => {
      const at = l * m + j, x = b.position[i * 3], y = b.position[i * 3 + 1], z = b.position[i * 3 + 2];
      const c = o.comb(x / k, (y - eye[1]) / k, (z - head[2]) / k);
      const len = o.length * k * Math.min(1, mask[i] * 1.15) * h;
      const bend = h * len * 0.9;
      position.set([x + normal[i * 3] * len + c[0] * bend, y + normal[i * 3 + 1] * len + c[1] * bend, z + normal[i * 3 + 2] * len + c[2] * bend], at * 3);
      norm.set([normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]], at * 3);
      root.set([x / k, (y - eye[1]) / k, (z - head[2]) / k], at * 3);
      info.set([h, mask[i]], at * 2);
    });
    for (let t = 0; t < tris.length; t++) index.push(to.get(tris[t])! + l * m);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  g.setAttribute("root", new THREE.BufferAttribute(root, 3));
  g.setAttribute("info", new THREE.BufferAttribute(info, 2));
  g.setIndex(index);
  const material = new THREE.MeshStandardMaterial({ color: o.colour, roughness: 0.62, side: THREE.DoubleSide });
  material.onBeforeCompile = (s) => {
    s.uniforms.field = { value: strandField() };
    s.uniforms.density = { value: o.density };
    s.vertexShader = "attribute vec2 info; attribute vec3 root; varying vec2 vInfo; varying vec3 vRoot;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvInfo = info; vRoot = root;");
    s.fragmentShader = "uniform sampler2D field; uniform float density; varying vec2 vInfo; varying vec3 vRoot;\n" + s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
       vec2 vAt = vec2(atan(vRoot.x, vRoot.z) / 3.14159265 * 3.0, vRoot.y / 9.0);
       vec4 tip = texture2D(field, vAt * density);
       float reach = tip.r * smoothstep(0.0, 0.55, vInfo.y + (tip.g - 0.5) * 0.35);
       if (reach < vInfo.x * 0.92 + 0.06) discard;
       float lock = texture2D(field, vec2(vAt.x * 1.1 + vAt.y * 0.12, vAt.y * 0.09)).g;
       float fine = texture2D(field, vec2(vAt.x * 2.7, vAt.y * 0.22)).r;
       diffuseColor.rgb *= mix(0.35, 1.5, vInfo.x) * mix(0.55, 1.7, lock * 0.6 + fine * 0.4);`,
    );
  };
  material.customProgramCacheKey = () => "hair";
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = true;
  return mesh;
}

/** Hairline: how far above the eyes hair starts, going round from the forehead to the nape. Model centimetres. */
function hairline(x: number, z: number): number {
  const a = (Math.abs(Math.atan2(x, z)) * 180) / Math.PI;
  const stops: [number, number][] = [[0, 6], [18, 6.2], [32, 5.9], [44, 4.6], [56, 2.2], [70, -1.2], [82, -2.4], [94, 0.2], [104, 0], [114, -3.6], [135, -6], [180, -6.8]];
  for (let i = 1; i < stops.length; i++) if (a <= stops[i][0]) {
    const [a0, h0] = stops[i - 1], [a1, h1] = stops[i];
    return h0 + (h1 - h0) * ((a - a0) / (a1 - a0));
  }
  return -7;
}

const scalp: Grow = (x, y, z) => smooth(-0.5, 1.5, y - hairline(x, z) + 0.22 * Math.sin(x * 2.3 + 1) + 0.16 * Math.sin(x * 5.1));

/** How much the roots darken the skin at a point, so short hair fades out instead of ending in dots. */
export function rootsAt(b: Body, look: AvatarLook, x: number, y: number, z: number): number {
  if (look.hair === "none") return 0;
  return scalp(x / b.k, (y - b.joint.eye[1]) / b.k, (z - b.joint.head[2]) / b.k, up);
}
const up = new THREE.Vector3(0, 1, 0);

/** Long hair: a curtain that follows the head, then hangs from its widest point and rests on the shoulders and back. */
function fall(b: Body, to: number, cloth?: (y: number) => number[][]): THREE.Mesh {
  const k = b.k, eye = b.joint.eye[1], n = 84;
  const crown = b.height + 0.55 * k;
  const head = slicer(b, (p) => p === PART.head || p === PART.neck), trunk = slicer(b, (p) => p === PART.torso || p === PART.armL || p === PART.armR);
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  const x0 = 0, z0 = b.joint.head[2] - 0.5 * k;
  let last = new Float32Array(K).fill(0.1);
  const C = 60;
  for (let j = 0; j <= n; j++) {
    const t = j / n, y = t < 0.3 ? crown - (crown - eye - 3 * k) * (1 - Math.cos((t / 0.3) * Math.PI * 0.5)) : eye + 3 * k - ((t - 0.3) / 0.7) * (eye + 3 * k - to);
    const own = y > eye - 9 * k ? tape(head(Math.min(y - 0.4 * k, b.height - 0.15)), x0, z0) : null;
    const rest = y < b.joint.neck[1] + 3 * k ? tape([...trunk(y), ...(cloth?.(y) ?? [])], x0, z0) : null;
    const dome = Math.sqrt(Math.min(1, Math.max(0.0004, (crown - y) / (2.4 * k))));
    const r = new Float32Array(K), below = y < eye + 2 * k;
    for (let i = 0; i < K; i++) {
      const skull = own ? own[i] + (0.9 + 0.7 * smooth(crown, eye, y)) * k * dome : 0;
      const shoulder = rest ? rest[i] + 0.8 * k : 0;
      // Hanging hair draws in a little under the jaw, and slides over the shoulders where it meets them.
      const hang = below ? last[i] * 0.996 : 0;
      const over = shoulder ? Math.min(shoulder, last[i] + 0.62 * k) : 0;
      r[i] = Math.max(skull, hang, over);
    }
    for (let q = 0; q < 2; q++) { const o = Float32Array.from(r); for (let i = 0; i < K; i++) r[i] = o[i] * 0.5 + (o[(i + 1) % K] + o[(i + K - 1) % K]) * 0.25; }
    last = r;
    // Open at the front: the parting closes above the hairline and frames the face below it.
    const h = (y - eye) / k, gap = (h > 7.2 ? 0 : 74 * smooth(7.2, 1, h) + 8 * smooth(0, -8, h)) / 180 * Math.PI;
    for (let c = 0; c <= C; c++) {
      const a = gap + (c / C) * (2 * Math.PI - 2 * gap), f = (a / (2 * Math.PI)) * K, i0 = Math.floor(f) % K, i1 = (i0 + 1) % K, m = f - Math.floor(f);
      const wave = 1 + 0.012 * Math.sin(c * 1.9 + y * 0.12) + 0.02 * smooth(eye, to, y) * Math.sin(c * 0.8 + y * 0.35);
      const R = (r[i0] * (1 - m) + r[i1] * m) * wave;
      const dx = DIR[i0][0] * (1 - m) + DIR[i1][0] * m, dz = DIR[i0][1] * (1 - m) + DIR[i1][1] * m;
      const ends = j === n ? Math.sin(c * 2.3) * 0.7 * k : 0;
      position.push(x0 + dx * R, y + ends, z0 + dz * R);
      uv.push((c / C) * 5, t * 1.4);
      if (j && c) { const q = j * (C + 1) + c, p = q - C - 1; index.push(p - 1, q - 1, p, p, q - 1, q); }
    }
  }
  const W = 512, cv = canvas(W, W), x = cv.getContext("2d")!, roll = dice(5);
  x.fillStyle = HAIR;
  x.fillRect(0, 0, W, W);
  for (let i = 0; i < 2600; i++) {
    x.strokeStyle = roll() > 0.5 ? `rgba(128,94,72,${0.05 + roll() * 0.18})` : `rgba(5,3,2,${0.08 + roll() * 0.28})`;
    x.lineWidth = 0.6 + roll() * 1.6;
    const at = roll() * W;
    x.beginPath();
    x.moveTo(at, 0);
    x.bezierCurveTo(at + (roll() - 0.5) * 16, W * 0.33, at + (roll() - 0.5) * 16, W * 0.66, at, W);
    x.stroke();
  }
  const map = new THREE.CanvasTexture(cv);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.setAttribute("normal", new THREE.BufferAttribute(normalsOf(Float32Array.from(position), index), 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.5, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function hair(b: Body, normal: Float32Array, look: AvatarLook, cloth?: (y: number) => number[][]): THREE.Object3D[] {
  const out: (THREE.Object3D | null)[] = [];
  const back = (x: number, y: number, z: number): [number, number, number] => [x * 0.03, -0.2, -0.5 - z * 0.02];
  if (look.hair === "crop") out.push(layers(b, normal, scalp, { length: 0.75, layers: 9, density: 2.4, comb: () => [0, 0, 0], colour: HAIR }));
  if (look.hair === "short") {
    // Longer on top, close at the sides, brushed up and to one side.
    const top: Grow = (x, y, z, n) => scalp(x, y, z, n) * (0.62 + 0.38 * smooth(2.5, 8, y)) * (0.74 + 0.26 * smooth(-2, 6, z)) * (1 - 0.42 * smooth(2.5, 6.5, Math.abs(x)));
    out.push(layers(b, normal, top, { length: 2.9, layers: 26, density: 1.5, comb: (x, y) => [0.42 * smooth(4, 9, y), -0.2, -0.3], colour: HAIR }));
  }
  if (look.hair === "wavy") {
    const top: Grow = (x, y, z, n) => scalp(x, y, z, n) * (0.42 + 0.58 * smooth(2, 8, y)) * (1 - 0.3 * smooth(3, 7, Math.abs(x))) * (0.82 + 0.18 * Math.sin(x * 1.7 + z * 0.9) * Math.cos(z * 1.5 + y));
    out.push(layers(b, normal, top, { length: 3.9, layers: 28, density: 0.9, comb: (x, y, z) => [Math.sin(z * 1.4 + y) * 0.45, -0.25, Math.cos(x * 1.3) * 0.35], colour: HAIR }));
  }
  if (look.hair === "long" || look.hair === "bun") {
    out.push(layers(b, normal, scalp, { length: look.hair === "bun" ? 1 : 1.5, layers: 12, density: 2, comb: back, colour: HAIR }));
    if (look.hair === "long") out.push(fall(b, b.joint.shoulder[1] - 12 * b.k, cloth));
    else out.push(bun(b));
  }
  if (look.beard !== "none") {
    const mouth = (b.joint.mouth[1] - b.joint.eye[1]) / b.k, front = (b.joint.mouth[2] - b.joint.head[2]) / b.k;
    const full = look.beard === "full";
    const jaw: Grow = (x, y, z) => {
      const ax = Math.abs(x);
      const cheek = -1.2 - 4.6 * smooth(7.6, 4.2, ax); // the line from the ear down to the corner of the mouth
      const side = smooth(0.5, -0.7, y - cheek) * smooth(mouth - 7.4, mouth - 5.2, y) * smooth(-1.5, 1.5, z);
      const lip = Math.hypot(ax / 2.75, (y - mouth - 0.02) / 1.15);
      const tash = smooth(1.2, 0.5, Math.abs(y - mouth - 1.45)) * smooth(3.4, 2.4, ax) * smooth(front - 4, front - 2.4, z);
      return Math.max(side, tash) * smooth(0.95, 1.2, lip) * (full ? 1 : 0.3);
    };
    out.push(layers(b, normal, jaw, { length: full ? 0.8 : 0.16, layers: full ? 12 : 3, density: full ? 2.2 : 4, comb: () => [0, -0.5, 0], colour: HAIR }));
  }
  return out.filter((x) => !!x);
}

function bun(b: Body): THREE.Mesh {
  const g = new THREE.SphereGeometry(3.3 * b.k, 32, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i)), s = 1 + 0.045 * Math.sin(a * 5 + p.getZ(i) * 1.6) + 0.02 * Math.sin(a * 17);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.94, p.getZ(i) * s * 0.82);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.5 }));
  m.position.set(0, b.joint.eye[1] + 1.5 * b.k, b.joint.head[2] - 12.6 * b.k);
  m.castShadow = true;
  return m;
}
