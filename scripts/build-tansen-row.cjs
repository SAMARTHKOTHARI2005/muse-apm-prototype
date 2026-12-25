/* eslint-disable @typescript-eslint/no-require-imports */
// The second demo merchant's catalogue: Tansen Row, a fictional occasion-wear house. Same photo pipeline, its own backdrop, sizes and prices.
// Run after scripts/lift-garments.swift has made the masks: node scripts/build-tansen-row.cjs
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cutout = require("./cutout.cjs");

const PHOTOS = "assets/source-images-4x", MASKS = "assets/avatar-masks", OUT = "public/images/tansen-row";
const HOUSE = [243, 233, 217]; // matches --color-studio in lib/merchants/tansen-row.ts

// Plain pale pieces dyed to new colours, keeping the cloth's own light and shade. `skip` leaves already-coloured parts (a leather insole) alone.
const DYES = {
  pyjama_ivory: ["pants_21", [240, 233, 218]], pyjama_black: ["pants_21", [36, 34, 36]], pyjama_wine: ["pants_21", [80, 26, 40]], pyjama_sand: ["pants_21", [192, 166, 124]],
  trouser_navy: ["pants_07", [30, 37, 56]], trouser_charcoal: ["pants_07", [64, 64, 69]],
  jutti_gold: ["footwear_20", [168, 132, 74], true], jutti_wine: ["footwear_20", [78, 24, 36], true], jutti_black: ["footwear_20", [32, 29, 30], true], jutti_navy: ["footwear_20", [28, 35, 58], true],
  oxford_black: ["footwear_06", [32, 30, 31]],
};

// source, id, name, price, colour, neutral, formality, occasions, styles, fit, fabric, description
const E = "engagement", F = "festive";
const KURTAS = [
  ["kurta_01", "TN-KU-01", "Ivory Mulmul Kurta", 4900, "ivory", true, 3, [F, E], ["festive", "minimal"], "Regular fit", "Cotton mulmul", "Soft, unlined mulmul for a daytime ceremony. The quietest kurta we make."],
  ["kurta_03", "TN-KU-02", "Olive Handloom Kurta", 5200, "olive", false, 3, [F], ["festive"], "Regular fit", "Handloom cotton", "Handloom cotton in deep olive, with a plain placket."],
  ["kurta_05", "TN-KU-03", "Indigo Vine Kurta", 5900, "ivory", false, 3, [F], ["festive"], "Regular fit", "Printed cotton silk", "Indigo vines trailing over ivory. Made for a mehendi lawn."],
  ["kurta_08", "TN-KU-04", "Ikat Stroke Kurta", 5600, "beige", false, 3, [F], ["festive"], "Relaxed fit", "Ikat cotton", "Slanting ikat strokes on natural cloth."],
  ["kurta_11", "TN-KU-05", "Plum Silk Kurta", 7900, "plum", false, 4, [E, F], ["festive", "classic"], "Regular fit", "Silk blend", "Plum that turns to wine under evening light."],
  ["kurta_12", "TN-KU-06", "Gulmohar Embroidered Kurta", 12500, "ivory", false, 5, [E, F], ["festive", "classic"], "Regular fit", "Embroidered silk", "Gulmohar branches embroidered from shoulder to cuff. For close family."],
  ["kurta_15", "TN-KU-07", "Night Buti Kurta", 6400, "navy", false, 4, [E, F], ["festive"], "Regular fit", "Cotton silk", "Small silver butis scattered over midnight blue."],
  ["kurta_16", "TN-KU-08", "Charcoal Pinstripe Kurta", 6900, "charcoal", true, 4, [E, F], ["classic", "minimal"], "Tailored fit", "Fine wool blend", "A tailored stripe in kurta length. Sits well under a jacket."],
  ["kurta_17", "TN-KU-09", "Zardozi Placket Kurta", 11900, "beige", true, 5, [E, F], ["festive", "classic"], "Regular fit", "Raw silk", "Raw silk with a hand-worked placket."],
  ["kurta_22", "TN-KU-10", "Chevron Panel Kurta", 8900, "navy", false, 4, [E, F], ["festive"], "Regular fit", "Cotton silk", "Half plain, half woven chevron. It does the talking."],
  ["kurta_25", "TN-KU-11", "Neel Jacquard Kurta", 8400, "powder blue", false, 4, [E, F], ["festive"], "Regular fit", "Silk jacquard", "Pale blue jacquard with a pattern you notice up close."],
];
const JACKETS = [
  ["blazer_18", "TN-JK-01", "Midnight Velvet Jacket", 24900, "navy", true, 5, [E, F], ["classic"], "Tailored fit", "Cotton velvet", "Deep velvet with a silk pocket square. For the reception."],
  ["blazer_21", "TN-JK-02", "Brocade Evening Jacket", 26900, "navy", false, 5, [E, F], ["festive", "classic"], "Tailored fit", "Silk brocade", "Tone-on-tone brocade that catches candlelight."],
  ["blazer_16", "TN-JK-04", "Rose Linen Jacket", 17900, "pink", false, 4, [E, F], ["classic"], "Regular fit", "Linen", "Dusty rose linen for a daytime wedding."],
  ["blazer_17", "TN-JK-05", "Ivory Stripe Jacket", 18500, "ivory", false, 4, [E, F], ["classic"], "Regular fit", "Linen blend", "Broad cream stripes, softly built."],
  ["blazer_24", "TN-JK-06", "Pista Linen Jacket", 17500, "sage", false, 4, [E, F], ["classic", "minimal"], "Regular fit", "Linen", "Pistachio linen. Lovely over ivory."],
  ["blazer_20", "TN-JK-07", "Black Double-Breasted Jacket", 22900, "black", true, 5, [E], ["classic"], "Tailored fit", "Barathea wool", "Double-breasted, for the most formal evenings."],
  ["blazer_12", "TN-JK-08", "Moss Wool Jacket", 16900, "olive", false, 4, [E], ["classic"], "Regular fit", "Wool", "Moss green wool with horn buttons."],
];
const BOTTOMS = [
  ["pyjama_ivory", "TN-PY-01", "Ivory Drawstring Pyjama", 2900, "ivory", true, 3, [E, F], ["festive", "minimal"], "Relaxed fit", "Cotton silk", "The pyjama every kurta wants."],
  ["pyjama_black", "TN-PY-02", "Black Drawstring Pyjama", 2900, "black", true, 3, [E, F], ["festive", "minimal"], "Relaxed fit", "Cotton silk", "For darker kurtas and later evenings."],
  ["pyjama_wine", "TN-PY-03", "Wine Drawstring Pyjama", 3200, "wine", false, 3, [E, F], ["festive"], "Relaxed fit", "Cotton silk", "A deep wine that lifts a plain ivory kurta."],
  ["pyjama_sand", "TN-PY-04", "Sand Drawstring Pyjama", 2900, "beige", true, 3, [E, F], ["festive"], "Relaxed fit", "Cotton silk", "Warm sand, for daytime functions."],
  ["trouser_navy", "TN-TR-01", "Navy Pleated Trousers", 4500, "navy", true, 4, [E, F], ["classic"], "Tailored fit", "Wool blend", "Pressed pleats, to wear with a jacket."],
  ["trouser_charcoal", "TN-TR-02", "Charcoal Pleated Trousers", 4500, "charcoal", true, 4, [E, F], ["classic"], "Tailored fit", "Wool blend", "The modern half of a kurta and trouser pairing."],
];
const SHOES = [
  ["jutti_gold", "TN-FW-01", "Gold Zari Juttis", 4200, "gold", true, 4, [E, F], ["festive"], "Zari and leather", "Gold zari over leather, finished by hand."],
  ["jutti_wine", "TN-FW-02", "Wine Embroidered Juttis", 3900, "wine", true, 4, [E, F], ["festive"], "Embroidered silk and leather", "Wine silk with tonal embroidery."],
  ["jutti_black", "TN-FW-03", "Black Embroidered Juttis", 3900, "black", true, 4, [E, F], ["festive"], "Embroidered silk and leather", "Black on black, for evening."],
  ["jutti_navy", "TN-FW-04", "Navy Embroidered Juttis", 3900, "navy", true, 4, [E, F], ["festive"], "Embroidered silk and leather", "Navy silk, softly shaped."],
  ["oxford_black", "TN-FW-05", "Black Cap-Toe Oxfords", 7900, "black", true, 5, [E], ["classic"], "Polished leather", "For the jacket and trouser evenings."],
];

let seed = 71202612;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const variants = (id, sizes) => sizes.map((size) => { const r = rand(); return { sku: `${id}-${size}`, size, stock: r < 0.07 ? 0 : 1 + Math.round(r * 5) }; }); // small runs

/** Returns [photo, mask] for a source, dyeing it first if needed. */
async function source(src) {
  const dye = DYES[src];
  if (!dye) return [path.join(PHOTOS, `${src}.png`), path.join(MASKS, `${src}.png`)];
  const [from, to, skip] = dye;
  const photo = path.join(PHOTOS, `${src}.png`), mask = path.join(MASKS, `${src}.png`);
  const { data, info } = await sharp(path.join(PHOTOS, `${from}.png`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = await sharp(path.join(MASKS, `${from}.png`)).resize(info.width, info.height).extractChannel(0).raw().toBuffer();
  const lum = (i) => 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
  const seen = [];
  for (let p = 0; p < m.length; p += 7) if (m[p] > 200) seen.push(lum(p * 3));
  seen.sort((a, b) => a - b);
  const mid = seen[seen.length >> 1];
  for (let p = 0; p < m.length; p++) {
    if (!m[p]) continue;
    const i = p * 3, k = Math.pow(lum(i) / mid, 1.25);
    const max = Math.max(data[i], data[i + 1], data[i + 2]), sat = max ? (max - Math.min(data[i], data[i + 1], data[i + 2])) / max : 0;
    const w = skip ? 1 - Math.min(1, Math.max(0, (sat - 0.36) / 0.16)) : 1;
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(data[i + c] * (1 - w) + Math.min(255, to[c] * k) * w);
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toFile(photo);
  fs.copyFileSync(path.join(MASKS, `${from}.png`), mask);
  return [photo, mask];
}

const LAYOUT = {
  top: { fillW: 0.8, fillH: 0.86 }, layer: { cutBottom: true, fillW: 0.86, headroom: 0.1 },
  bottom: { cutBottom: true, fillW: 0.84, headroom: 0.08 }, footwear: { shadow: true, fillW: 0.86, fillH: 0.62 },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f));
  const products = [];
  const shelf = async (rows, slot, category, sizes) => {
    for (const r of rows) {
      const [src, id, name, price, colour, neutral, formality, occasions, styles] = r;
      const [fit, fabric, description] = slot === "footwear" ? [undefined, r[9], r[10]] : r.slice(9);
      const [photo, maskFile] = await source(src);
      const tmp = path.join(OUT, `${id}.tmp.jpg`);
      await cutout(photo, tmp, { ...LAYOUT[slot], maskFile, house: HOUSE });
      const hash = crypto.createHash("sha1").update(fs.readFileSync(tmp)).digest("hex").slice(0, 8);
      const file = `${id.toLowerCase()}-${hash}.jpg`;
      fs.renameSync(tmp, path.join(OUT, file));
      products.push({ id, name, slot, category, price, colour, neutral, formality, occasions, styles, variants: variants(id, sizes), active: true, image: `/images/tansen-row/${file}`, description, fit, fabric });
    }
  };
  await shelf(KURTAS, "top", "Kurtas", ["36", "38", "40", "42", "44", "46"]);
  await shelf(JACKETS, "layer", "Evening jackets", ["36", "38", "40", "42", "44"]);
  await shelf(BOTTOMS, "bottom", "Pyjamas & trousers", ["S", "M", "L", "XL"]);
  await shelf(SHOES, "footwear", "Juttis & shoes", ["6", "7", "8", "9", "10", "11"]);
  fs.writeFileSync("data/merchants/tansen-row/products.json", JSON.stringify(products, null, 2) + "\n");
  console.log(`${products.length} Tansen Row products written`);
})();
