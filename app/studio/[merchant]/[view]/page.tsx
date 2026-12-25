import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandView } from "@/components/studio/views/brand";
import { CatalogueView } from "@/components/studio/views/catalogue";
import { DemandView } from "@/components/studio/views/demand";
import { ExperimentView } from "@/components/studio/views/experiment";
import { InstallView } from "@/components/studio/views/install";
import { SetsView } from "@/components/studio/views/sets";
import { VIEWS } from "@/lib/studio/views";

export const instant = false;

const PAGES: Record<string, () => React.ReactNode> = { demand: DemandView, sets: SetsView, catalogue: CatalogueView, experiment: ExperimentView, brand: BrandView, install: InstallView };

export const generateStaticParams = () => Object.keys(PAGES).map((view) => ({ view }));

export async function generateMetadata({ params }: PageProps<"/studio/[merchant]/[view]">): Promise<Metadata> {
  const { view } = await params;
  return { title: VIEWS.find((v) => v.id === view)?.label };
}

export default async function Page({ params }: PageProps<"/studio/[merchant]/[view]">) {
  const { view } = await params;
  if (!Object.hasOwn(PAGES, view)) notFound();
  const View = PAGES[view];
  return <View />;
}
