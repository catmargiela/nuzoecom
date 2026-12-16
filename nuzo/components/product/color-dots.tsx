import { COLORS } from "@/lib/catalog/colors";
import type { ColorId } from "@/lib/catalog/types";

interface ColorDotsProps {
  colors: readonly ColorId[];
}

/** Read-only swatches shown on product cards. */
export function ColorDots({ colors }: ColorDotsProps) {
  const names = colors.map((id) => COLORS[id].name).join(", ");
  return (
    <span className="flex items-center gap-2">
      {colors.map((id) => (
        <span
          key={id}
          aria-hidden="true"
          className="size-3.5 rounded-full border border-ink/15"
          style={{ backgroundColor: COLORS[id].hex }}
        />
      ))}
      <span className="sr-only">Coloris : {names}</span>
    </span>
  );
}
