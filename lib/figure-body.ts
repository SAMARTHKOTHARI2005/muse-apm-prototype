// The figure's body: one human shape per sex, reshaped by height, weight and a few choices. No drawing here, so it can be tested.
// Centimetres. Floor at y = 0, facing +z, the figure's own left at +x. Built by scripts/build-body.cjs from MakeHuman's CC0 model.
import meta from "@/data/figure-mesh.json";
import type { Shape } from "./figure";

export type P3 = [number, number, number];
/** Which part of the body a point belongs to, as written by the build script. */
export const PART = { torso: 0, handL: 1, handR: 2, armL: 3, armR: 4, foot: 5, legL: 6, legR: 7, neck: 8, head: 9 } as const;

export interface Raw {
  points: Int16Array;
  triangles: Uint16Array;
  part: Uint8Array;
}
export interface Body {
  position: Float32Array;
  part: Uint8Array;
  /** Skin first, then eyelashes. */
  triangles: Uint16Array;
  skinTriangles: number;
  height: number;
  /** Size against the model's own height. */
  k: number;
  joint: Record<"shoulder" | "elbow" | "wrist" | "neck" | "head" | "crown" | "eye" | "hip" | "knee" | "ankle" | "mouth", P3>;
}

export const readRaw = (points: ArrayBuffer, mesh: ArrayBuffer): Raw => ({
  points: new Int16Array(points),
  triangles: new Uint16Array(mesh, 0, meta.triangles * 3),
  part: new Uint8Array(mesh, meta.triangles * 6),
});

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function buildBody(raw: Raw, shape: Shape): Body {
  const sex = meta.sexes[shape.sex], n = meta.count;
  const [mid, thin, heavy] = sex.bmi;
  const light = shape.bmi < mid;
  const mix = light ? Math.min(1.05, (mid - shape.bmi) / (mid - thin)) : Math.min(1.2, (shape.bmi - mid) / (heavy - mid));
  const from = light ? n : n * 2;
  const k = shape.heightCm / sex.height, H = shape.heightCm;
  const fork = H * 0.48, longer = fork * (1 + shape.legs * 0.035);

  /** Height, then the optional shoulders, middle and legs. The same for skin and joints, so they stay together. */
  const reshape = (x: number, y: number, z: number, arm: boolean): P3 => {
    x *= k; y *= k; z *= k;
    const side = Math.sign(x);
    const up = smooth(0.58, 0.76, y / H) * (1 - smooth(0.83, 0.87, y / H));
    x += side * shape.shoulders * 1.5 * (arm ? 1 : up * smooth(4, 15, Math.abs(x)));
    const waist = Math.exp(-(((y / H - 0.6) / 0.085) ** 2));
    if (arm) x += side * Math.max(0, shape.middle) * 0.9 * smooth(0.8, 0.65, y / H);
    else {
      x *= 1 + shape.middle * 0.055 * waist;
      z *= 1 + shape.middle * 0.11 * waist;
    }
    y = y < fork ? (y / fork) * longer : longer + ((y - fork) * (H - longer)) / (H - fork);
    return [x, y, z];
  };

  const position = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const c = (a: number) => (raw.points[i * 3 + a] + raw.points[(from + i) * 3 + a] * mix) * meta.scale;
    const p = raw.part[i];
    position.set(reshape(c(0), c(1), c(2), p >= PART.handL && p <= PART.armR), i * 3);
  }
  const joints = sex.joints as unknown as Record<string, P3[]>;
  const at = (name: string, arm = false): P3 => {
    const v = joints[name], other = v[light ? 1 : 2];
    const c = (a: number) => v[0][a] + (other[a] - v[0][a]) * mix;
    return reshape(c(0), c(1), c(2), arm);
  };
  return {
    position, part: raw.part, triangles: raw.triangles, skinTriangles: meta.skinTriangles, height: H, k,
    joint: {
      shoulder: at("upperarm01.L.head", true), elbow: at("lowerarm01.L.head", true), wrist: at("wrist.L.head", true),
      neck: at("neck01.head"), head: at("head.head"), crown: at("head.tail"), eye: at("eye.L.head"),
      hip: at("upperleg01.L.head"), knee: at("lowerleg01.L.head"), ankle: at("foot.L.head"), mouth: at("oris05.tail"),
    },
  };
}

/** Smooth directions for shading, from any triangle list. `same` pairs points that share a place but not a texture. */
export function normalsOf(position: Float32Array, index: ArrayLike<number>, same: [number, number][] = []): Float32Array {
  const out = new Float32Array(position.length);
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
    const ux = position[b] - position[a], uy = position[b + 1] - position[a + 1], uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a], vy = position[c + 1] - position[a + 1], vz = position[c + 2] - position[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const i of [a, b, c]) { out[i] += x; out[i + 1] += y; out[i + 2] += z; }
  }
  for (const [p, q] of same) for (let a = 0; a < 3; a++) out[p * 3 + a] = out[q * 3 + a] = out[p * 3 + a] + out[q * 3 + a];
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
    out[i] /= l; out[i + 1] /= l; out[i + 2] /= l;
  }
  return out;
}
