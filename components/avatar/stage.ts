// The studio the figure stands in: loads the body, dresses it, lights it, and paints one still at a time onto a plain canvas.
// One hidden renderer serves every figure on the page, because browsers only allow a few 3D surfaces at once.
import * as THREE from "three";
import type { AvatarLook, Garment, Shape } from "@/lib/figure";
import { buildBody, normalsOf, PART, readRaw, type Body, type Raw } from "@/lib/figure-body";
import { dressLower, dressUpper, readCut, type Cut, type Dressed, type Mesh } from "@/lib/figure-cloth";
import { eyes, facePaint, faceUv, hair, HAIR, rootsAt } from "./head";

export interface Outfit {
  top?: Garment;
  bottom?: Garment;
  footwear?: Garment;
  layer?: Garment;
}

/** The figure stands in a frame this many centimetres tall, so a taller person really looks taller. */
const FRAME_CM = 212;
const BASE_LAYER = "#8d8a86"; // plain underlayer where nothing is chosen yet

// ---------- Loading ----------

const once = <T,>(make: (key: string) => Promise<T>) => {
  const kept = new Map<string, Promise<T>>();
  return (key: string) => {
    let hit = kept.get(key);
    if (!hit) {
      hit = make(key);
      hit.catch(() => kept.delete(key)); // so the next look can try again
      kept.set(key, hit);
    }
    return hit;
  };
};
const bytes = once(async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Could not load ${url}`);
  return r.arrayBuffer();
});
const loadBody = once<Raw>(async (sex) => readRaw(...(await Promise.all([bytes(`/figure/${sex}.bin`), bytes("/figure/mesh.bin")]))));

interface Cloth {
  garment: Garment;
  cut: Cut;
  map: THREE.CanvasTexture;
  columns?: { top: Float32Array; low: Float32Array; tall: number };
}

/** A product photo made ready to wrap: cloth colour runs past every edge, and only the hem and neckline stay cut out. */
const loadCloth = once<Cloth>(async (key) => {
  const g = JSON.parse(key) as Garment;
  const img = await new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => fail(new Error(`Could not load ${g.src}`));
    i.src = g.src;
  });
  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, w, h), px = d.data;
  const solid = Uint8Array.from({ length: w * h }, (_, i) => (px[i * 4 + 3] > 127 ? 1 : 0));
  const cut = readCut(g, w, h, (a, b) => px[(b * w + a) * 4 + 3]);
  const open = !!g.open;
  let columns: Cloth["columns"];
  if (g.kind === "shoe") {
    const top = new Float32Array(w), low = new Float32Array(w);
    for (let a = 0; a < w; a++) {
      let t = -1, l = -1;
      for (let b = 0; b < h; b++) if (solid[b * w + a]) { if (t < 0) t = b; l = b; }
      top[a] = t < 0 ? NaN : t / h;
      low[a] = t < 0 ? NaN : (l + 1) / h;
    }
    for (let a = 1; a < w; a++) if (isNaN(top[a])) { top[a] = top[a - 1]; low[a] = low[a - 1]; }
    for (let a = w - 2; a >= 0; a--) if (isNaN(top[a])) { top[a] = top[a + 1]; low[a] = low[a + 1]; }
    columns = { top, low, tall: 1 / g.aspect };
  }
  // Last row of cloth in each column of the trunk: the real hem.
  const hem = new Int32Array(w).fill(h);
  if (g.kind !== "shoe" && g.kind !== "trousers") {
    const wide = cut.half[cut.half.length - 12] * h * 0.97;
    for (let a = 0; a < w; a++) {
      if (Math.abs(a - w / 2) > wide) continue;
      let b = h - 1;
      while (b > h * 0.8 && !solid[b * w + a]) b--;
      hem[a] = b;
    }
    for (let a = 1; a < w; a++) if (hem[a] === h && hem[a - 1] < h && a > w / 2) hem[a] = hem[a - 1];
    for (let a = w - 2; a >= 0; a--) if (hem[a] === h && hem[a + 1] < h && a < w / 2) hem[a] = hem[a + 1];
  }
  for (let b = 0; b < h; b++) {
    let last = -1;
    const copy = (to: number, from: number) => { for (let k = 0; k < 3; k++) px[to * 4 + k] = px[from * 4 + k]; };
    // Take colour from a little inside the edge, where the photo's backdrop hasn't mixed in.
    const inset = Math.max(2, Math.round(h * 0.006));
    for (let pass = 0; pass < 2; pass++) {
      last = -1;
      for (let i = 0; i < w; i++) {
        const a = pass ? w - 1 - i : i, at = b * w + a, step = pass ? 1 : -1;
        if (solid[at]) { const deep = at + step * inset; last = solid[deep] && Math.floor(deep / w) === b ? deep : at; }
        else if (last >= 0 && (!pass || a < w / 2 || !px[at * 4 + 3])) { copy(at, last); px[at * 4 + 3] = 255; }
      }
    }
    for (let a = 0; a < w; a++) {
      const at = b * w + a;
      px[at * 4 + 3] = open ? (solid[at] ? 255 : 0) : b > hem[a] ? 0 : 255;
    }
  }
  x.putImageData(d, 0, 0);
  if (g.opening) {
    x.beginPath();
    const p = g.opening.map(([u, v]) => [w / 2 + u * h, Math.max(-4, v * h)]);
    const low = p.reduce((m, q, i) => (q[1] > p[m][1] ? i : m), 0);
    x.moveTo(p[0][0], -4);
    for (let i = 0; i < p.length; i++) {
      const next = p[i + 1];
      if (i === low || !next) x.lineTo(p[i][0], p[i][1]);
      else x.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + next[0]) / 2, (p[i][1] + next[1]) / 2);
    }
    x.lineTo(p.at(-1)![0], -4);
    // A little shade where the cloth folds over, then cut the neckline out.
    x.globalCompositeOperation = "source-atop";
    x.strokeStyle = "rgba(20,14,10,0.3)";
    x.lineWidth = h * 0.012;
    x.filter = `blur(${h * 0.004}px)`;
    x.stroke();
    x.filter = "none";
    x.globalCompositeOperation = "destination-out";
    x.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { garment: g, cut, map, columns };
});

// ---------- Pieces ----------

const geometry = (m: Mesh) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  return g;
};

function cloth(c: Cloth, d: Dressed): THREE.Object3D[] {
  // The photo already carries the cloth's own light and shade, so the lamps only add shape.
  const material = new THREE.MeshStandardMaterial({ map: c.map, roughness: 0.92, alphaTest: 0.5, side: THREE.DoubleSide });
  return d.parts.map((p) => {
    const m = new THREE.Mesh(geometry(p), material);
    m.castShadow = m.receiveShadow = true;
    return m;
  });
}

function shoes(c: Cloth, b: Body, open: boolean): THREE.Object3D[] {
  const k = b.k, S = 48, Q = 28;
  const { top, low, tall } = c.columns!;
  // The photos are taken from the front corner, so they look slightly longer than the shoe.
  const long = 29.5 * k, wide = 10.2 * k, perPhoto = (long * 1.06) * tall;
  const heel = b.joint.ankle[2] - 7.4 * k;
  const material = new THREE.MeshStandardMaterial({ map: c.map, roughness: 0.55, alphaTest: 0.5, side: THREE.DoubleSide });
  const base = Math.max(...low);
  return [1, -1].map((side) => {
    const position: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i <= S; i++) {
      const s = i / S, a = Math.round((0.03 + s * 0.94) * (top.length - 1));
      // Width along a foot: round heel, narrow waist, broad ball, tapered toe curving inwards.
      const round = Math.min(1, Math.sqrt(Math.max(0, 1 - ((0.13 - Math.min(0.13, s)) / 0.13) ** 2)));
      const toe = Math.sqrt(Math.max(0, 1 - ((Math.max(0.76, s) - 0.76) / 0.24) ** 2.2));
      const half = (wide / 2) * (0.74 + 0.26 * Math.sin(Math.min(1, Math.max(0, (s - 0.18) / 0.62)) * Math.PI * 0.62)) * round * toe * (open ? 1.06 : 1);
      const height = Math.max(0.6 * k, (base - top[a]) * perPhoto) * (0.5 + 0.5 * Math.max(round, 0.3)) * lerpToe(s) * k0(s);
      const inward = -side * Math.sin(Math.max(0, s - 0.45) * 1.9) * 0.9 * k;
      for (let j = 0; j <= Q; j++) {
        const t = (j / Q) * Math.PI, cos = Math.cos(t), sin = Math.sin(t);
        const x = Math.sign(cos) * Math.abs(cos) ** 0.55 * half, y = sin ** 0.62 * height;
        position.push(b.joint.ankle[0] * side + x + inward, y, heel + s * long);
        const v = base - (y / Math.max(0.01, height)) * (base - top[a] - 0.012);
        uv.push(a / (top.length - 1), 1 - Math.min(low[a] - 0.012, v));
        if (i && j) { const q = i * (Q + 1) + j, p = q - Q - 1; index.push(p - 1, q - 1, p, p, q - 1, q); }
      }
    }
    const pos = Float32Array.from(position);
    const m = new THREE.Mesh(geometry({ position: pos, uv: Float32Array.from(uv), index: Uint32Array.from(index), normal: normalsOf(pos, index) }), material);
    m.castShadow = m.receiveShadow = true;
    return m;
  });
}
/** The photo's angle makes the instep look taller than it is. */
const k0 = (s: number) => 0.72 + 0.2 * Math.min(1, Math.max(0, (s - 0.45) / 0.4));
const lerpToe = (s: number) => (s < 0.93 ? 1 : 1 - ((s - 0.93) / 0.07) ** 2 * 0.35);

/** Skin. Points under clothes are tucked in so nothing shows through, whatever the body. */
function skin(b: Body, shape: Shape, look: AvatarLook, covered: { top?: Dressed; bottom?: Dressed; shoes: boolean; openShoes: boolean }): { objects: THREE.Object3D[]; normal: Float32Array } {
  const n = b.part.length, normal = normalsOf(b.position, b.triangles.subarray(0, b.skinTriangles * 3));
  const position = Float32Array.from(b.position), colour = new Float32Array(n * 3), uv = new Float32Array(n * 2), hide = new Uint8Array(n);
  const tone = new THREE.Color(shape.skin.base), under = new THREE.Color(BASE_LAYER), rose = new THREE.Color("#b0563f"), roots = new THREE.Color(HAIR), c = new THREE.Color();
  const { top, bottom } = covered, H = b.height;
  for (let i = 0; i < n; i++) {
    const p = b.part[i], x = b.position[i * 3], y = b.position[i * 3 + 1], z = b.position[i * 3 + 2];
    const arm = p === PART.armL || p === PART.armR, hand = p === PART.handL || p === PART.handR, trunk = p === PART.torso || p === PART.legL || p === PART.legR;
    let tuck = 0;
    if (top) {
      if (trunk && y > top.hem + 2 && y < top.top) tuck = Math.max(tuck, Math.min(1, (b.joint.neck[1] - 1 - y) / 6));
      if (arm && (top.sleeveEnd === undefined || y > top.sleeveEnd + 1)) tuck = 1;
      if (hand && top.sleeveEnd !== undefined && y > top.sleeveEnd + 1) tuck = 1;
      if (trunk && y > top.hem + 4 && (y < b.joint.shoulder[1] - H * 0.07 || (Math.abs(x) > 9.5 * b.k && y < top.top))) hide[i] = 1;
      if (arm && top.sleeveEnd !== undefined && y > top.sleeveEnd + 5) hide[i] = 1;
    }
    if (bottom && trunk && y < bottom.top - 2) { tuck = 1; if (y > bottom.hem + 6) hide[i] = 1; }
    if (p === PART.foot || (y < H * 0.055 && !hand)) { if (covered.shoes && !covered.openShoes) hide[i] = 1; }
    if (covered.openShoes && p === PART.foot) {
      // Sit the foot inside the straps, on the footbed.
      const m = b.joint.ankle[0] * Math.sign(x), low = Math.max(0, 1 - y / (9 * b.k));
      position[i * 3] = m + (x - m) * (1 - 0.24 * low);
      position[i * 3 + 1] = y + 1.6 * b.k * low;
      position[i * 3 + 2] = z - Math.max(0, z - b.joint.ankle[2]) * 0.05;
    }
    if (tuck > 0) for (let a = 0; a < 3; a++) position[i * 3 + a] -= normal[i * 3 + a] * 0.7 * tuck;
    // Plain base layer until something is chosen.
    const vest = !top && ((p === PART.torso && y < b.joint.neck[1] - 1.5) || (arm && y > b.joint.shoulder[1] - H * 0.075));
    const shorts = !bottom && (trunk && y < H * 0.6 && y > H * 0.36);
    if (vest || shorts) c.copy(under);
    else {
      c.copy(tone);
      if (hand) c.lerp(rose, 0.1);
      if (p === PART.head && Math.abs(x) > 6.6 * b.k) c.lerp(rose, 0.16); // ears
      if (p === PART.foot) c.lerp(rose, 0.08);
      if (p === PART.head || p === PART.neck) c.lerp(roots, rootsAt(b, look, x, y, z) * 0.82);
    }
    colour.set([c.r, c.g, c.b], i * 3);
    uv.set(faceUv(b, x, y), i * 2);
  }
  const face: number[] = [], rest: number[] = [];
  for (let t = 0; t < b.skinTriangles * 3; t += 3) {
    const [p, q, r] = [b.triangles[t], b.triangles[t + 1], b.triangles[t + 2]];
    if (hide[p] && hide[q] && hide[r]) continue;
    const front = [p, q, r].every((i) => b.part[i] === PART.head && normal[i * 3 + 2] > -0.05 && b.position[i * 3 + 2] > b.joint.head[2] - 1 && Math.abs(b.position[i * 3]) < 7.4 * b.k && Math.abs(b.position[i * 3 + 1] - b.joint.eye[1]) < 12.5 * b.k);
    (front ? face : rest).push(p, q, r);
  }
  const make = (index: number[], material: THREE.Material) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(position, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colour, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  // Upper lashes only: at this size the lower ones read as smudged make-up.
  const lash: number[] = [];
  for (let t = b.skinTriangles * 3; t < b.triangles.length; t += 3) {
    const tri = b.triangles.subarray(t, t + 3);
    if (tri.every((i) => b.position[i * 3 + 1] > b.joint.eye[1] - 0.1 * b.k)) lash.push(...tri);
  }
  return {
    normal,
    objects: [
      make(rest, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })),
      make(face, new THREE.MeshStandardMaterial({ map: facePaint(b, look, shape.skin), roughness: 0.58 })),
      make(lash, new THREE.MeshStandardMaterial({ color: "#120c0a", roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: look.presentation === "feminine" ? 0.85 : 0.55 })),
    ],
  };
}

/** A soft pool of shade under the feet. */
let shade: THREE.CanvasTexture | null = null;
function ground(): THREE.Mesh {
  if (!shade) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const x = c.getContext("2d")!, g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(46,36,26,0.5)");
    g.addColorStop(0.45, "rgba(46,36,26,0.2)");
    g.addColorStop(1, "rgba(46,36,26,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    shade = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(94, 62), new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.05, 4);
  return m;
}

// ---------- The studio ----------

let studio: { renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; key: THREE.DirectionalLight; lights: THREE.Object3D[] } | null = null;

function open() {
  if (studio) return studio;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  const camera = new THREE.PerspectiveCamera(20, 1, 50, 2000);
  const sky = new THREE.HemisphereLight("#fffaf3", "#b9a797", 2.05);
  const key = new THREE.DirectionalLight("#fff3e4", 1.75);
  key.position.set(-130, 260, 250);
  key.target.position.set(0, 100, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -110, right: 110, top: 130, bottom: -130, near: 50, far: 700 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.7;
  key.shadow.radius = 5;
  const rim = new THREE.DirectionalLight("#dfe9ff", 0.7);
  rim.position.set(200, 180, -180);
  studio = { renderer, camera, key, lights: [sky, key, key.target, rim] };
  return studio;
}

/** Can this browser draw the figure at all? */
export function canDraw(): boolean {
  try {
    open();
    return true;
  } catch {
    return false;
  }
}

export interface Standing {
  /** Paints the figure turned by `turn` radians. `close` moves in on the face. */
  draw: (to: HTMLCanvasElement, turn: number, zoom?: number, at?: number) => void;
  dispose: () => void;
}

export async function stand(shape: Shape, look: AvatarLook, outfit: Outfit): Promise<Standing> {
  const ready = (g?: Garment) => (g ? loadCloth(JSON.stringify(g)) : undefined);
  const [raw, top, bottom, footwear, layer] = await Promise.all([loadBody(shape.sex), ready(outfit.top), ready(outfit.bottom), ready(outfit.footwear), ready(outfit.layer)]);
  const b = buildBody(raw, shape);
  const figure = new THREE.Group();
  const openShoes = !!footwear?.garment.open;

  // Dressed from the inside out, so every piece goes over the one before.
  const trousers = bottom && dressLower(bottom.garment, bottom.cut, b, { ease: shape.ease });
  const worn = trousers ? [trousers] : [];
  const hem = layer && dressUpper(layer.garment, layer.cut, b, { ease: shape.ease }).hem;
  const shirt = top && dressUpper(top.garment, top.cut, b, { ease: shape.ease, under: hem === undefined ? undefined : hem + 3, over: worn });
  const jacket = layer && dressUpper(layer.garment, layer.cut, b, { ease: shape.ease, over: shirt ? [...worn, shirt] : worn });
  if (jacket) figure.add(...cloth(layer, jacket));
  if (shirt) figure.add(...cloth(top, shirt));
  if (trousers) figure.add(...cloth(bottom, trousers));
  if (footwear) figure.add(...shoes(footwear, b, openShoes));

  const upper = jacket ? { ...jacket, top: Math.max(jacket.top, shirt?.top ?? 0) } : shirt;
  const s = skin(b, shape, look, { top: upper, bottom: trousers, shoes: !!footwear, openShoes });
  figure.add(...s.objects, eyes(b), ...hair(b, s.normal, look, upper?.outline));

  const scene = new THREE.Scene();
  scene.add(figure);
  scene.add(ground());

  return {
    draw(to, turn, zoom = 1, at) {
      const { renderer, camera, lights } = open();
      if (!to.width || !to.height) return;
      // Drawn larger than shown, then scaled down: fine hair and cloth edges stay smooth.
      const over = Math.max(1, Math.min(1.6, 2400 / Math.max(to.width, to.height)));
      const w = Math.round(to.width * over), h = Math.round(to.height * over);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const tall = Math.max(FRAME_CM, 96 / camera.aspect);
      const far = tall / 2 / Math.tan((camera.fov * Math.PI) / 360) / zoom;
      const look2 = at !== undefined ? at : zoom > 1 ? THREE.MathUtils.lerp(tall / 2 - 8, b.height * 0.9, Math.min(1, (zoom - 1) / 1.4)) : tall / 2 - 8;
      camera.position.set(0, look2 + 14, far);
      camera.lookAt(0, look2, 0);
      camera.updateProjectionMatrix();
      figure.rotation.y = turn;
      scene.add(...lights);
      renderer.render(scene, camera);
      const ctx = to.getContext("2d")!;
      ctx.clearRect(0, 0, to.width, to.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(renderer.domElement, 0, 0, to.width, to.height);
    },
    dispose() {
      const kept = new Set([...[top, bottom, footwear, layer].map((c) => c?.map), shade ?? undefined]);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        const m = o.material as THREE.MeshStandardMaterial;
        if (m.map && !kept.has(m.map as THREE.CanvasTexture)) m.map.dispose();
        m.dispose();
      });
    },
  };
}
