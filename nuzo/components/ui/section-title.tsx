import type { ReactNode } from "react";

interface SectionTitleProps {
  children: ReactNode;
  id?: string;
}

/** Italic title framed by two hairlines, as "Nos essentiels" on the mockup. */
export function SectionTitle({ children, id }: SectionTitleProps) {
  return (
    <div className="flex items-center gap-5 sm:gap-8">
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
      <h2
        id={id}
        className="font-display text-[2.4rem] leading-none font-normal italic sm:text-5xl"
      >
        {children}
      </h2>
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
    </div>
  );
}
