interface ClassNameProps {
  className?: string;
}

/** Didone "N" drawn on a 32 × 36 grid: thin stems, heavy diagonal, hairline serifs. */
interface MonogramProps {
  transform: string;
  className?: string;
}

function MonogramN({ transform, className = "fill-ink-soft" }: MonogramProps) {
  return (
    <g transform={transform} className={className}>
      <rect x="3" y="0.6" width="1.5" height="34.6" />
      <polygon points="3,0.6 9.4,0.6 29,36 22.6,36" />
      <rect x="27.5" y="0.6" width="1.5" height="35.4" />
      <rect x="0" y="0" width="10" height="1.2" />
      <rect x="0.3" y="34.8" width="7.5" height="1.2" />
      <rect x="23.6" y="0" width="8.2" height="1.2" />
    </g>
  );
}

/** The NUZO monogram: the "N" framed by a double arch, as in the brand charter. */
interface ArchMarkProps extends ClassNameProps {
  /** "current" draws the N in the text colour, for dark backgrounds. */
  monogram?: "soft" | "current";
}

export function ArchMark({ className = "", monogram = "soft" }: ArchMarkProps) {
  return (
    <svg viewBox="0 0 60 72" className={className} aria-hidden="true" focusable="false">
      <path
        d="M2 71V30a28 28 0 0 1 56 0v41z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M6.5 66.5V30.5a23.5 23.5 0 0 1 47 0v36z"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.7"
      />
      <MonogramN
        transform="translate(12.4 22) scale(1.1)"
        className={monogram === "current" ? "fill-current" : "fill-ink-soft"}
      />
    </svg>
  );
}

/** Compact logo used in the header: monogram above the wordmark. */
export function HeaderLogo({ className = "" }: ClassNameProps) {
  return (
    <span className={`flex flex-col items-center text-ink-soft ${className}`}>
      <ArchMark className="h-8 w-auto text-ink lg:h-9" />
      <span className="mt-1 pl-[0.3em] font-display text-[1.55rem] leading-none font-medium tracking-[0.3em] lg:text-[1.85rem]">
        NUZO
      </span>
    </span>
  );
}

interface BrandLockupProps extends ClassNameProps {
  size?: "md" | "lg";
}

/** Full lockup from the charter: monogram, wordmark and "Rangement & Beauté" baseline. */
export function BrandLockup({ className = "", size = "md" }: BrandLockupProps) {
  const isLarge = size === "lg";
  return (
    <div className={`flex flex-col items-center text-ink-soft ${className}`}>
      <ArchMark className={`w-auto text-ink ${isLarge ? "h-24 sm:h-28" : "h-14"}`} />
      <span
        className={`mt-4 pl-[0.34em] font-display leading-none font-medium tracking-[0.34em] ${
          isLarge ? "text-6xl sm:text-7xl" : "text-4xl"
        }`}
      >
        NUZO
      </span>
      <span className="mt-4 flex items-center gap-4 text-[0.68rem] tracking-[0.38em] uppercase">
        <span aria-hidden="true" className={`h-px bg-current opacity-60 ${isLarge ? "w-16" : "w-8"}`} />
        <span className="pl-[0.38em]">Rangement & Beauté</span>
        <span aria-hidden="true" className={`h-px bg-current opacity-60 ${isLarge ? "w-16" : "w-8"}`} />
      </span>
    </div>
  );
}
