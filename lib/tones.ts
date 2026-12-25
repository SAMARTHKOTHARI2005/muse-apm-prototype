// How light or dark a catalogue colour reads. Used to build one long line of similar tones.
const DARK = ["black", "navy", "charcoal", "brown", "green", "teal", "wine", "maroon", "indigo"];
const LIGHT = ["white", "ivory", "beige", "powder blue", "lavender", "pink", "sage", "grey"];

export const toneOf = (colour: string): "dark" | "light" | "mid" => (DARK.includes(colour) ? "dark" : LIGHT.includes(colour) ? "light" : "mid");
