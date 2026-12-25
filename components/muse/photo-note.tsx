import { CameraIcon } from "@/components/ui/icons";

/** Says plainly that trying clothes on your own photo is part of the full product and not of this demo. */
export function PhotoNote({ dark = false, className = "" }: { dark?: boolean; className?: string }) {
  return (
    <aside className={`flex gap-3 rounded-2xl p-4 text-[13px] leading-relaxed ${dark ? "bg-paper/10 text-paper/85" : "bg-linen text-graphite"} ${className}`}>
      <CameraIcon size={20} className="mt-0.5 shrink-0" />
      <p>
        <strong className={`block text-[14px] font-medium ${dark ? "text-paper" : "text-ink"}`}>Next: see it on your own photo</strong>
        In the full product you can add a photo of yourself and see any outfit on you. This demo doesn&apos;t include that and never asks for a photo, so Muse dresses a figure built from your measurements.
      </p>
    </aside>
  );
}
