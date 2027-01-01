import type { Choice } from "@/lib/catalog/types";

interface ColorDotsProps {
  label: string;
  choices: readonly Choice[];
}

/** Read-only swatches shown on product cards; each colour once, whatever the other options. */
export function ColorDots({ label, choices }: ColorDotsProps) {
  const names = choices.map((choice) => choice.name).filter(Boolean).join(", ");
  const swatches = [...new Set(choices.flatMap((choice) => choice.hex ?? []))];
  if (!names) return null;
  return (
    <span className="flex flex-wrap items-center gap-2">
      {swatches.map((hex) => (
        <span key={hex} aria-hidden="true" className="size-3.5 rounded-full border border-ink/15" style={{ backgroundColor: hex }} />
      ))}
      <span className="sr-only">{label} : {names}</span>
    </span>
  );
}
