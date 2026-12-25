/* eslint-disable @typescript-eslint/no-require-imports */
// Builds data/products.json and public/images/products/*.jpg from the raw photos in assets/source-images.
// Run: node scripts/build-catalogue.cjs   (add --data-only to skip image processing)
// Sizes, stock, prices and copy are made up for the demo; the photo picks and crops are deliberate.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cutout = require("./cutout.cjs");

const RAW = "assets/source-images";
const OUT = "public/images/products";
// 4x upscales made locally with Real-ESRGAN (realesrgan-x4plus); used for pixels when present.
const HIRES = "assets/source-images-4x";

const OCC = { E: "engagement", F: "festive", O: "office", D: "date", C: "casual" };
const STY = { cl: "classic", mi: "minimal", st: "streetwear", sc: "smart-casual", fe: "festive" };

// [source, id, name, price, colour, neutral, formality, occasions, styles, fit, fabric, description]
const TOPS_SHIRTS = [
  ["grid1_shirt_05", "UT-SH-01", "Sky Oxford Shirt", 1299, "powder blue", true, 3, "EODC", "cl mi sc", "Regular fit", "Cotton oxford", "The shirt every wardrobe starts with. Soft oxford weave, button-down collar, holds a crease all day."],
  ["grid2_shirt_06", "UT-SH-02", "Navy Twill Shirt", 1499, "navy", true, 3, "EOD", "cl mi", "Slim fit", "Cotton twill", "Deep navy twill with a subtle sheen. Sharp enough under a blazer, easy enough on its own."],
  ["grid1_shirt_10", "UT-SH-03", "Black Evening Shirt", 1799, "black", true, 4, "EDF", "mi cl", "Slim fit", "Cotton sateen", "A clean black shirt with a soft sateen finish, cut for evenings that start at dinner and end late."],
  ["grid2_shirt_10", "UT-SH-04", "Lavender Oxford Shirt", 1399, "lavender", false, 3, "OED", "cl sc", "Regular fit", "Cotton oxford", "A quiet lavender that photographs beautifully. Pairs with grey, navy and stone."],
  ["grid2_shirt_07", "UT-SH-05", "Blue Pinstripe Shirt", 1499, "powder blue", false, 3, "O", "cl", "Slim fit", "Cotton poplin", "Fine pinstripes on crisp poplin. The boardroom shirt that still feels light."],
  ["grid2_shirt_13", "UT-SH-06", "Windowpane Check Shirt", 1599, "beige", false, 2, "CDO", "sc", "Relaxed fit", "Brushed cotton", "Warm sand with an espresso windowpane. Weekend-ready, office-acceptable."],
  ["grid2_shirt_14", "UT-SH-07", "Flannel Check Shirt", 1699, "navy", false, 2, "C", "st sc", "Relaxed fit", "Cotton flannel", "Brushed flannel in navy and ecru plaid. Wear it buttoned or open over a tee."],
  ["grid1_shirt_08", "UT-SH-08", "Olive Linen Pocket Shirt", 1799, "olive", false, 2, "CD", "sc mi", "Relaxed fit", "Pure linen", "Garment-washed linen in olive with a single chest pocket. Gets better every wash."],
  ["grid1_shirt_16", "UT-SH-09", "Textured Linen Shirt", 1899, "ivory", true, 3, "EDFC", "mi cl", "Regular fit", "Linen-cotton jacquard", "An ivory linen blend with a tonal woven texture. Reads dressy without trying."],
  ["grid1_shirt_25", "UT-SH-10", "Dusty Rose Linen Shirt", 1699, "pink", false, 2, "DC", "sc", "Relaxed fit", "Pure linen", "Washed rose linen for long lunches and late sunsets."],
  ["grid2_shirt_17", "UT-SH-11", "Line Floral Shirt", 1799, "black", false, 2, "DC", "st sc", "Regular fit", "Viscose", "Hand-drawn florals in sand on black viscose. Fluid drape, made for nights out."],
  ["grid2_shirt_19", "UT-SH-12", "Sage Band-Collar Shirt", 1699, "sage", false, 3, "FDEC", "fe sc mi", "Regular fit", "Linen-cotton", "A mandarin collar in soft sage. Works with a kurta-pyjama crowd and a dinner crowd alike."],
  ["grid2_shirt_20", "UT-SH-13", "Rust Ikat Shirt", 1899, "rust", false, 2, "FCD", "fe sc", "Regular fit", "Handloom cotton", "Ikat-inspired weave in burnt rust. A festive shirt that doesn't need a festival."],
  ["grid2_shirt_21", "UT-SH-14", "Palm Print Shirt", 1499, "navy", false, 1, "C", "st", "Relaxed fit", "Cotton-viscose", "Oversized palm fronds on navy. Holiday energy, city-proof."],
  ["grid2_shirt_23", "UT-SH-15", "Striped Band-Collar Shirt", 1699, "beige", false, 3, "FCD", "fe mi", "Regular fit", "Cotton dobby", "Tonal sand stripes and a band collar. Pairs with kurta trousers or chinos."],
  ["grid2_shirt_28", "UT-SH-16", "Woven Stripe Shirt", 1999, "brown", false, 3, "FDE", "fe cl", "Regular fit", "Yarn-dyed cotton", "Rich brown with a woven heritage stripe. Quietly festive, quietly expensive."],
  ["grid2_shirt_16", "UT-SH-17", "Washed Denim Shirt", 1699, "powder blue", false, 2, "C", "st sc", "Regular fit", "Cotton denim", "Mid-wash denim with twin flap pockets. A layer, a shirt, a jacket - all three."],
  ["grid2_shirt_12", "UT-SH-18", "Bold Stripe Shirt", 1499, "navy", false, 2, "CD", "st", "Relaxed fit", "Cotton poplin", "Wide navy and ecru stripes, roomy cut. Tuck it in or leave it out."],
];

const TOPS_POLOS = [
  ["polo_tshirt_03", "UT-PO-01", "Cable-Knit Polo", 1399, "wine", false, 3, "DCO", "sc cl", "Regular fit", "Cotton knit", "A textured cable knit in deep wine. Polished enough for dinner."],
  ["polo_tshirt_04", "UT-PO-02", "Sage Knit Polo", 1299, "sage", false, 2, "CD", "sc mi", "Regular fit", "Cotton knit", "Ribbed sage knit with a soft collar. The smart-casual answer to a tee."],
  ["polo_tshirt_05", "UT-PO-03", "Rugby Stripe Polo", 1199, "navy", false, 1, "C", "st", "Relaxed fit", "Heavy cotton jersey", "Navy and ecru block stripes, heavyweight jersey."],
  ["polo_tshirt_07", "UT-PO-04", "Textured Knit Polo", 1299, "powder blue", false, 2, "CDO", "sc", "Regular fit", "Cotton knit", "A waffle-textured knit in pale blue. Breathes well on hot days."],
  ["polo_tshirt_09", "UT-PO-05", "Contrast-Collar Polo", 1099, "green", false, 2, "C", "cl sc", "Regular fit", "Cotton piqué", "Bottle green piqué with an ecru collar. A little retro, very wearable."],
  ["polo_tshirt_10", "UT-PO-06", "Ribbed Knit Polo", 1399, "beige", true, 3, "DOC", "mi sc", "Regular fit", "Cotton-modal knit", "Vertical rib in warm sand. Wear it under a blazer instead of a shirt."],
  ["polo_tshirt_14", "UT-PO-07", "Tonal Palm Polo", 1199, "black", true, 2, "CD", "st", "Regular fit", "Cotton jacquard", "Black-on-black palm jacquard. Only shows up close."],
  ["polo_tshirt_17", "UT-PO-08", "Navy Knit Polo", 1299, "navy", true, 3, "ODC", "cl mi", "Regular fit", "Cotton knit", "Fine-gauge navy knit. Goes with everything you own."],
  ["polo_tshirt_24", "UT-PO-09", "Tipped Piqué Polo", 999, "rust", false, 1, "C", "cl", "Regular fit", "Cotton piqué", "Burnt orange piqué with tipped collar and cuffs."],
  ["polo_tshirt_19", "UT-PO-10", "Cabana Stripe Polo", 1199, "ivory", false, 1, "C", "st sc", "Relaxed fit", "Cotton jersey", "Vertical navy stripes on ecru. Beach club, then brunch."],
];

const TOPS_KURTAS = [
  ["kurta_02", "UT-KU-01", "Buti Print Short Kurta", 1499, "navy", false, 3, "FC", "fe", "Regular fit", "Cotton", "Navy cotton with a hand-block buti print. Light enough for a long day of celebrations."],
  ["kurta_04", "UT-KU-02", "Wine Embroidered Kurta", 2499, "wine", false, 4, "FE", "fe cl", "Regular fit", "Cotton silk", "Deep wine with a tonal embroidered placket. For sangeets and pujas."],
  ["kurta_06", "UT-KU-03", "Mustard Kurta", 1599, "mustard", false, 3, "FC", "fe", "Regular fit", "Cotton slub", "Sunny mustard slub cotton. Haldi-ready."],
  ["kurta_07", "UT-KU-04", "Powder Blue Kurta", 1599, "powder blue", false, 3, "FC", "fe mi", "Regular fit", "Cotton linen", "A pale blue cotton-linen kurta with clean lines. Easy daytime festive."],
  ["kurta_09", "UT-KU-05", "Bottle Green Embroidered Kurta", 2999, "green", false, 4, "FE", "fe", "Regular fit", "Cotton silk", "Bottle green with gold-tone embroidery across the chest. A statement for the big night."],
  ["kurta_10", "UT-KU-06", "Sand Textured Kurta", 2699, "beige", true, 4, "FE", "fe cl", "Regular fit", "Linen blend", "Warm sand linen with a tonal woven texture. Quietly ceremonial, easy to style."],
  ["kurta_13", "UT-KU-07", "Black Silk-Blend Kurta", 2199, "black", true, 4, "FED", "fe mi", "Slim fit", "Silk blend", "Pure black with a soft sheen. Minimal, modern, festive."],
  ["kurta_14", "UT-KU-08", "Sage Placket Kurta", 1999, "sage", false, 3, "FE", "fe", "Regular fit", "Cotton linen", "Sage cotton-linen with a tone-on-tone embroidered placket."],
  ["kurta_18", "UT-KU-09", "Teal Jacquard Kurta", 2399, "teal", false, 4, "FE", "fe", "Regular fit", "Cotton jacquard", "A deep teal jacquard that catches the light. Wedding-guest ready."],
  ["kurta_19", "UT-KU-10", "Lilac Kurta", 1699, "lavender", false, 3, "FC", "fe", "Regular fit", "Cotton", "Soft lilac cotton for daytime functions."],
  ["kurta_20", "UT-KU-11", "Midnight Embroidered Kurta", 3499, "black", true, 5, "FE", "fe cl", "Regular fit", "Silk blend", "Black silk blend with antique-gold embroidery at the placket, cuffs and hem. Our most formal kurta."],
  ["kurta_21", "UT-KU-12", "Maroon Buti Kurta", 1799, "maroon", false, 3, "FC", "fe", "Regular fit", "Cotton", "Maroon cotton with an all-over buti motif."],
  ["kurta_23", "UT-KU-13", "Ivory Kurta with Stole", 3299, "ivory", true, 5, "FE", "fe cl", "Regular fit", "Cotton silk", "Ivory cotton silk with a matching bordered stole. Ceremony dressing, simplified."],
  ["kurta_24", "UT-KU-14", "Rust Pocket Kurta", 1599, "rust", false, 3, "FC", "fe", "Regular fit", "Cotton slub", "Earthy rust with a patch pocket. Pairs with ivory trousers or denim."],
];

const BOTTOMS = [
  ["pants_01", "UT-TR-01", "Black Tailored Trousers", 1499, "black", true, 4, "EODF", "cl mi", "Slim fit", "Poly-wool", "Flat-front black trousers with a pressed crease. The suit trouser, sold alone.", "Trousers"],
  ["pants_02", "UT-TR-02", "Navy Tailored Trousers", 1499, "navy", true, 4, "EOD", "cl", "Slim fit", "Poly-wool", "Navy with a sharp crease. Pairs with white, sky and grey.", "Trousers"],
  ["pants_03", "UT-TR-03", "Charcoal Wool-Blend Trousers", 1899, "charcoal", true, 4, "EOD", "cl mi", "Slim fit", "Wool blend", "Charcoal wool blend with a soft hand and clean drape.", "Trousers"],
  ["pants_04", "UT-TR-04", "Stone Pleated Trousers", 1399, "beige", true, 3, "ODFE", "sc cl", "Tapered fit", "Cotton twill", "Single-pleat stone trousers with a tapered leg. Works with kurtas and shirts.", "Trousers"],
  ["pants_06", "UT-TR-05", "Grey Flannel Trousers", 1799, "grey", true, 4, "OE", "cl", "Slim fit", "Wool flannel", "Mid-grey flannel. Timeless with navy and white.", "Trousers"],
  ["pants_07", "UT-TR-06", "Ivory Chinos", 1299, "ivory", true, 2, "CDF", "sc mi", "Slim fit", "Stretch cotton", "Clean ivory chinos. Summer weddings, weekend lunches.", "Trousers"],
  ["pants_08", "UT-TR-07", "Olive Chinos", 1299, "olive", true, 2, "CD", "sc", "Slim fit", "Stretch cotton", "Olive stretch chinos that go with every shirt you own.", "Trousers"],
  ["pants_10", "UT-TR-08", "Slate Blue Chinos", 1299, "navy", true, 2, "CDO", "sc", "Slim fit", "Stretch cotton", "Dusty slate blue - a softer alternative to navy.", "Trousers"],
  ["pants_11", "UT-TR-09", "Khaki Cargo Trousers", 1499, "beige", true, 1, "C", "st", "Relaxed fit", "Cotton canvas", "Relaxed cargos in khaki canvas with flap pockets.", "Trousers"],
  ["pants_21", "UT-TR-10", "Ecru Drawstring Trousers", 1199, "ivory", true, 2, "FC", "fe mi", "Relaxed fit", "Cotton linen", "Easy drawstring trousers in ecru cotton-linen. Made to go under a kurta.", "Trousers"],
  ["pants_05", "UT-TR-11", "Espresso Tailored Trousers", 1599, "brown", true, 4, "EODF", "cl", "Slim fit", "Poly-wool", "Deep brown tailoring - unexpected with ivory, sky blue or sage.", "Trousers"],
  ["pants_16", "UT-JN-01", "Light Wash Jeans", 1699, "powder blue", true, 1, "C", "st", "Straight fit", "Rigid denim", "Light vintage wash in a straight leg.", "Jeans"],
  ["pants_17", "UT-JN-02", "Indigo Jeans", 1899, "indigo", true, 2, "CD", "cl sc", "Slim fit", "Stretch denim", "Dark indigo, minimal fading. The going-out jean.", "Jeans"],
  ["pants_18", "UT-JN-03", "Washed Black Jeans", 1899, "black", true, 2, "CD", "st mi", "Straight fit", "Stretch denim", "Washed black with a straight leg.", "Jeans"],
  ["pants_19", "UT-JN-04", "Ecru Jeans", 1799, "ivory", true, 2, "CD", "mi sc", "Straight fit", "Rigid denim", "Undyed ecru denim. Pairs with everything dark.", "Jeans"],
];

const FOOTWEAR = [
  ["footwear_01", "UT-FW-01", "White Leather Sneakers", 1799, "white", true, 2, "CD", "mi sc st", "Leather", "Clean white leather low-tops on a cushioned cupsole."],
  ["footwear_02", "UT-FW-02", "Black Leather Sneakers", 1799, "black", true, 2, "CD", "mi st", "Leather", "All-black leather sneakers. Sharp enough with tailoring."],
  ["footwear_03", "UT-FW-03", "Retro Runner Sneakers", 2299, "beige", true, 1, "C", "st", "Suede and mesh", "A chunky retro runner in sand suede and mesh."],
  ["footwear_06", "UT-FW-04", "Cap-Toe Oxfords", 2799, "brown", true, 5, "EO", "cl", "Calf leather", "Brown calf leather oxfords with a cap toe. The formal shoe."],
  ["footwear_07", "UT-FW-05", "Wingtip Brogues", 2099, "brown", true, 4, "EOD", "cl", "Calf leather", "Full brogue detailing in dark brown leather."],
  ["footwear_08", "UT-FW-06", "Horsebit Loafers", 1899, "black", true, 4, "EDO", "cl", "Polished leather", "Polished black loafers with a metal bit. Effortless with trousers or a kurta."],
  ["footwear_22", "UT-FW-07", "Leather Court Sneakers", 1899, "white", true, 2, "CDO", "mi sc cl", "Leather", "White leather court sneakers with a tan heel tab. Smart enough for a dinner or a relaxed office."],
  ["footwear_24", "UT-FW-08", "Canvas Plimsolls", 1199, "white", true, 1, "C", "mi st", "Cotton canvas", "Classic white canvas plimsolls with a navy foxing stripe."],
  ["footwear_17", "UT-FW-09", "Strap Sandals", 1299, "black", true, 1, "C", "st", "Webbing and rubber", "Adjustable black strap sandals on a cushioned sole. Built for travel days."],
  ["footwear_16", "UT-FW-10", "Two-Strap Sandals", 1199, "brown", true, 1, "CF", "st", "Leather and cork", "Buckled leather sandals on a cork footbed."],
  ["footwear_19", "UT-FW-11", "Woven Leather Sandals", 1399, "tan", true, 2, "FC", "fe sc", "Hand-woven leather", "Hand-woven tan leather slip-ons. Breezy with kurtas and chinos."],
  ["footwear_20", "UT-FW-12", "Embroidered Juttis", 1299, "ivory", true, 3, "F", "fe", "Embroidered leather", "Ivory juttis with tonal thread embroidery. The finishing touch for festive looks."],
  ["footwear_25", "UT-FW-13", "Double Monk Straps", 2699, "brown", true, 4, "EO", "cl", "Calf leather", "Brown double monk straps with brass buckles."],
  ["footwear_23", "UT-FW-14", "Canvas Espadrilles", 999, "navy", true, 1, "CD", "mi", "Canvas and jute", "Navy canvas on a hand-stitched jute sole."],
];

const LAYERS = [
  ["blazer_01", "UT-BZ-01", "Navy Hopsack Blazer", 4999, "navy", true, 4, "EOD", "cl", "Tailored fit", "Wool blend", "A navy hopsack blazer with a soft shoulder. The most useful jacket you'll own.", "Blazers"],
  ["blazer_02", "UT-BZ-02", "Shawl-Lapel Dinner Blazer", 6999, "black", true, 5, "E", "cl", "Tailored fit", "Wool with satin lapel", "Black with a satin shawl lapel. For receptions and black-tie evenings.", "Blazers"],
  ["blazer_03", "UT-BZ-03", "Prince of Wales Check Blazer", 5499, "grey", true, 4, "OE", "cl", "Tailored fit", "Wool blend", "Soft grey check with a hint of texture."],
  ["blazer_05", "UT-BZ-04", "Ecru Linen Blazer", 4499, "ivory", true, 3, "EDF", "sc mi", "Relaxed fit", "Linen", "Unstructured ecru linen. Summer weddings sorted."],
  ["blazer_06", "UT-BZ-05", "Forest Green Blazer", 4999, "green", false, 4, "ED", "cl sc", "Tailored fit", "Wool blend", "Deep forest green - a confident alternative to navy."],
  ["blazer_07", "UT-BZ-06", "Burgundy Velvet Blazer", 5999, "wine", false, 5, "EF", "cl fe", "Tailored fit", "Cotton velvet", "Plush burgundy velvet for cocktail nights and sangeets."],
  ["blazer_10", "UT-BZ-07", "Ivory Double-Breasted Blazer", 5999, "ivory", true, 5, "E", "cl", "Tailored fit", "Wool blend", "Six-button ivory double-breasted. Made for the engagement photos."],
  ["blazer_13", "UT-BZ-08", "Black Bandhgala Jacket", 5499, "black", true, 5, "FE", "fe cl", "Tailored fit", "Wool blend", "A black bandhgala with a mandarin collar. Wear it over a kurta or a shirt."],
  ["blazer_14", "UT-BZ-09", "Powder Blue Blazer", 4499, "powder blue", false, 3, "ED", "sc", "Tailored fit", "Linen blend", "Light powder blue for day events."],
  ["blazer_22", "UT-BZ-10", "Camel Blazer", 4999, "tan", true, 4, "ODE", "cl sc", "Tailored fit", "Wool blend", "Warm camel - pairs with denim, grey and black."],
  ["blazer_25", "UT-BZ-11", "Corduroy Blazer", 4499, "brown", true, 3, "DC", "sc", "Relaxed fit", "Cotton corduroy", "Chocolate corduroy with patch pockets. Easy, unfussy tailoring."],
  ["grid2_shirt_15", "UT-LY-01", "Olive Utility Overshirt", 1999, "olive", false, 2, "C", "st sc", "Relaxed fit", "Cotton twill", "Heavy olive twill with flap pockets. Layer it over a tee or polo.", "Jackets"],
];

// Images whose garment runs off the edge of the frame need a looser fit.
// Every piece is centred in the same 4:5 frame; each category gets one fit box so a row looks even.
const IMAGE_OPTS = {
  // Cropped at the hem in the source sheets: sit flush on the bottom edge, same headroom for every piece.
  top: { cutBottom: true, fillW: 0.84, headroom: 0.1 },
  polo: { cutBottom: true, fillW: 0.86, headroom: 0.12 },
  bottom: { cutBottom: true, fillW: 0.84, headroom: 0.08 },
  layer: { cutBottom: true, fillW: 0.86, headroom: 0.1 },
  // Whole garments: centred.
  kurta: { fillW: 0.8, fillH: 0.86 },
  footwear: { shadow: true, fillW: 0.86, fillH: 0.62 },
};

// Light garments on a light backdrop need a stricter cut.
const TUNE = { footwear_22: { hiresMask: true, T: 16, step: 2 }, footwear_24: { hiresMask: true, T: 16, step: 2 }, kurta_10: { hiresMask: true, T: 22, step: 3 }, kurta_23: { hiresMask: true, maskFile: "assets/avatar-masks/kurta_23.png" }, kurta_14: { hiresMask: true, T: 16, step: 2 }, grid1_shirt_16: { T: 24, step: 5 }, footwear_20: { T: 20, step: 4 }, footwear_01: { T: 20, step: 4 }, pants_07: { T: 22, step: 4 }, pants_21: { T: 20, step: 4 }, pants_19: { T: 22, step: 4 }, blazer_05: { T: 22, step: 4 }, blazer_10: { T: 20, step: 4 } };

let seed = 20261225;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
function variants(id, sizes) {
  return sizes.map((size, i) => {
    const r = rand();
    const edge = i === 0 || i === sizes.length - 1;
    const stock = r < 0.08 ? 0 : Math.round((edge ? 2 : 4) + r * (edge ? 4 : 9));
    return { sku: `${id}-${size}`, size, stock: SOLD_OUT.includes(id) ? 0 : stock };
  });
}
// A sold-out piece keeps the demo honest: Muse must never recommend it.
const SOLD_OUT = ["UT-KU-02"];

const products = [];
function add(rows, slot, category, sizes, opts) {
  for (const r of rows) {
    const [src, id, name, price, colour, neutral, formality, occ, sty, fit, fabric, description, cat] = r;
    const tuned = TUNE[src] ?? {};
    products.push({
      id, name, slot, category: cat ?? category, price, colour, neutral, formality,
      occasions: [...occ].map((c) => OCC[c]),
      styles: sty.split(" ").map((s) => STY[s]),
      variants: variants(id, sizes),
      active: true,
      image: `/images/products/${id.toLowerCase()}.jpg`, // replaced by a content-hashed name below
      description, fit, fabric,
      _src: src, _opts: { ...opts, ...tuned },
    });
  }
}
add(TOPS_SHIRTS, "top", "Shirts", ["S", "M", "L", "XL", "XXL"], IMAGE_OPTS.top);
add(TOPS_POLOS, "top", "Polos", ["S", "M", "L", "XL"], IMAGE_OPTS.polo);
add(TOPS_KURTAS, "top", "Kurtas", ["S", "M", "L", "XL", "XXL"], IMAGE_OPTS.kurta);
add(BOTTOMS, "bottom", "Trousers", ["30", "32", "34", "36", "38"], IMAGE_OPTS.bottom);
add(FOOTWEAR.map((r) => [...r.slice(0, 9), "", ...r.slice(9)]), "footwear", "Shoes", ["7", "8", "9", "10", "11"], IMAGE_OPTS.footwear);
add(LAYERS, "layer", "Blazers", ["S", "M", "L", "XL"], IMAGE_OPTS.layer);
for (const p of products) if (p.slot === "footwear") delete p.fit;

(async () => {
  const withImages = !process.argv.includes("--data-only");
  if (withImages) {
    fs.mkdirSync(OUT, { recursive: true });
    for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f));
  }
  for (const p of products) {
    const base = p.id.toLowerCase();
    if (withImages) {
      const hires = path.join(HIRES, `${p._src}.png`);
      const tmp = path.join(OUT, `${base}.tmp.jpg`);
      // Pale garments on a pale backdrop: find the edge on the sharper 4x image itself.
      if (p._opts.hiresMask) await cutout(hires, tmp, { ...p._opts, band: 120 });
      else await cutout(path.join(RAW, `${p._src}.png`), tmp, { ...p._opts, hires: fs.existsSync(hires) ? hires : undefined });
      // A content hash in the name, so browsers and the image optimiser never show a stale photo.
      const hash = crypto.createHash("sha1").update(fs.readFileSync(tmp)).digest("hex").slice(0, 8);
      fs.renameSync(tmp, path.join(OUT, `${base}-${hash}.jpg`));
    }
    const file = fs.readdirSync(OUT).find((f) => f.startsWith(`${base}-`) && f.endsWith(".jpg"));
    if (!file) throw new Error(`No image for ${p.id}; run without --data-only`);
    p.image = `/images/products/${file}`;
  }
  const clean = products.map(({ _src, _opts, ...p }) => p); // eslint-disable-line @typescript-eslint/no-unused-vars
  fs.writeFileSync("data/merchants/urban-theory/products.json", JSON.stringify(clean, null, 2) + "\n");
  console.log(`${clean.length} products written`);
})();
