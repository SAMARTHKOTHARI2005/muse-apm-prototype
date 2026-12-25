// Muse's colour vocabulary. Every merchant describes products with these names, so shoppers' words mean the same thing in every store.
export const SWATCH: Record<string, string> = {
  white: "#ffffff", ivory: "#f1ead8", beige: "#d9c7a6", tan: "#b9875a", gold: "#c2a05a", brown: "#5b3a26", black: "#1d1c19", grey: "#9a9a96",
  charcoal: "#45464a", navy: "#1f2a44", "powder blue": "#a9c2df", indigo: "#2b3a67", sage: "#a4b59a", olive: "#5d6438", green: "#25432f",
  teal: "#1f4f55", wine: "#6a2234", plum: "#5e3b4c", maroon: "#7a2a2a", rust: "#b0532b", mustard: "#c99a2e", pink: "#d6a1a0", lavender: "#c2b2dc",
};

export const COLOURS = Object.keys(SWATCH);

const DARK = ["black", "navy", "charcoal", "brown", "green", "teal", "wine", "plum", "maroon", "indigo"];
const LIGHT = ["white", "ivory", "beige", "powder blue", "lavender", "pink", "sage", "grey"];

/** How light or dark a colour reads. Used to build one long line of similar tones. */
export const toneOf = (colour: string): "dark" | "light" | "mid" => (DARK.includes(colour) ? "dark" : LIGHT.includes(colour) ? "light" : "mid");
