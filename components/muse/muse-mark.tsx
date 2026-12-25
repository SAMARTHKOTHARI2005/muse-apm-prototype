// Muse's own mark: a small lit sphere. It stirs while Muse is working and is still the rest of the time.
export function MuseMark({ size = 28, busy = false, className = "" }: { size?: number; busy?: boolean; className?: string }) {
  return <span aria-hidden className={`muse-mark ${busy ? "is-busy" : ""} ${className}`} style={{ width: size, height: size }} />;
}
