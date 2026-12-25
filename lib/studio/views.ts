/** The Studio's pages, in the order they appear. The first is the front page. */
export const VIEWS = [
  { id: "", label: "Overview", about: "How Muse is doing in your store" },
  { id: "demand", label: "Demand", about: "What shoppers asked for, and where they left with nothing" },
  { id: "sets", label: "Sets", about: "Outfits you've approved, and how they're doing" },
  { id: "catalogue", label: "Catalogue", about: "How well Muse can work with what you stock" },
  { id: "experiment", label: "Experiment", about: "Whether Muse makes you more money than your store does without it" },
  { id: "brand", label: "Brand and rules", about: "How Muse sounds, looks and behaves in your store" },
  { id: "install", label: "Install", about: "Put Muse on your own website" },
] as const;

export type ViewId = (typeof VIEWS)[number]["id"];
