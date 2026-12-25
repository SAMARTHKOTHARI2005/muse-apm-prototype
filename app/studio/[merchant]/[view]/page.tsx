import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnalyticsView } from "@/components/studio/views/analytics";
import { BrandView } from "@/components/studio/views/brand";
import { CatalogueView } from "@/components/studio/views/catalogue";
import { ConnectView } from "@/components/studio/views/connect";
import { ExperimentView } from "@/components/studio/views/experiment";
import { InsightsView } from "@/components/studio/views/insights";
import { PlanView } from "@/components/studio/views/plan";
import { SetsView } from "@/components/studio/views/sets";
import { SettingsView } from "@/components/studio/views/settings";
import { WidgetView } from "@/components/studio/views/widget";
import { VIEWS, type ViewId } from "@/lib/studio/views";

export const instant = false;

const PAGES: Record<Exclude<ViewId, "">, () => React.ReactNode> = {
  analytics: AnalyticsView,
  brand: BrandView,
  catalogue: CatalogueView,
  connect: ConnectView,
  experiment: ExperimentView,
  insights: InsightsView,
  plan: PlanView,
  sets: SetsView,
  settings: SettingsView,
  widget: WidgetView,
};

export const generateStaticParams = () => Object.keys(PAGES).map((view) => ({ view }));

export async function generateMetadata({ params }: PageProps<"/studio/[merchant]/[view]">): Promise<Metadata> {
  const { view } = await params;
  return { title: VIEWS.find((v) => v.id === view)?.label };
}

export default async function Page({ params }: PageProps<"/studio/[merchant]/[view]">) {
  const { view } = await params;
  if (!Object.hasOwn(PAGES, view)) notFound();
  const View = PAGES[view as keyof typeof PAGES];
  return <View />;
}
