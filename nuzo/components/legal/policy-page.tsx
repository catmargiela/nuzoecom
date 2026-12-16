import type { ReactNode } from "react";
import { Breadcrumb } from "../ui/breadcrumb";
import { routes } from "@/lib/routes";

interface PolicyPageProps {
  title: string;
  /** Date of the last change, written out ("16 décembre 2026"). */
  updated: string;
  children: ReactNode;
}

/** Shared frame of the legal pages, with readable prose spacing. */
export function PolicyPage({ title, updated, children }: PolicyPageProps) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-10 lg:py-14">
      <Breadcrumb items={[{ label: "Accueil", href: routes.home }, { label: title }]} />
      <h1 className="mt-8 font-display text-5xl italic">{title}</h1>
      <p className="mt-3 text-ink-soft">Dernière mise à jour : {updated}</p>
      <div className="mt-8 text-[1.08rem] leading-relaxed [&_a]:text-mauve-deep [&_a]:underline [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-3xl [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </div>
    </div>
  );
}

/** Placeholder for a fact only the shop owner can give (company number, address…). */
interface ToCompleteProps {
  children: ReactNode;
}

export function ToComplete({ children }: ToCompleteProps) {
  return <mark className="rounded-[2px] bg-powder/50 px-1 text-ink">[À compléter : {children}]</mark>;
}
