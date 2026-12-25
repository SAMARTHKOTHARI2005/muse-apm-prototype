/** The Studio's pages, grouped as they appear in the menu. The first is the front page. */
export const VIEWS = [
  { id: "", group: "Performance", label: "Overview", about: "How Muse is doing in your store" },
  { id: "analytics", group: "Performance", label: "Analytics", about: "What shoppers asked for, and how each product did" },
  { id: "insights", group: "Performance", label: "Insights", about: "What to do next, and the numbers behind it" },
  { id: "experiment", group: "Performance", label: "Experiment", about: "Whether Muse makes you more money than your store does without it" },
  { id: "catalogue", group: "Store", label: "Catalogue", about: "The products Muse can use, and how ready they are" },
  { id: "sets", group: "Store", label: "Sets", about: "Outfits you sell together, and how they're doing" },
  { id: "brand", group: "Muse", label: "Brand", about: "How Muse speaks, and what it favours" },
  { id: "widget", group: "Muse", label: "Widget", about: "How Muse looks in your store" },
  { id: "settings", group: "Muse", label: "Settings", about: "What Muse may do, and what it may suggest" },
  { id: "connect", group: "Account", label: "Set up", about: "Connect your store and put Muse on it" },
  { id: "plan", group: "Account", label: "Plan and usage", about: "What you've used, and what you pay" },
] as const;

export type ViewId = (typeof VIEWS)[number]["id"];
