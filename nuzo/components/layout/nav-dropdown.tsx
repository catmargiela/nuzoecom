"use client";

import Link from "next/link";
import { useId } from "react";
import { useDisclosure } from "@/lib/hooks/use-disclosure";
import type { NavLink } from "@/lib/routes";
import { ChevronDownIcon } from "../ui/icons";

interface NavDropdownProps {
  label: string;
  links: readonly NavLink[];
}

/** Disclosure menu: opens on click, closes on Escape, outside click or focus leaving it. */
export function NavDropdown({ label, links }: NavDropdownProps) {
  const { open, setOpen, rootRef, buttonRef, onBlur } = useDisclosure();
  const panelId = useId();

  return (
    <div ref={rootRef} className="relative" onBlur={onBlur}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="flex items-center gap-1.5 py-2 text-[1.05rem] transition-colors hover:text-mauve-deep"
      >
        {label}
        <ChevronDownIcon className={`text-sm transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={panelId} hidden={!open} className="absolute top-full left-0 z-50 pt-3">
        <ul className="min-w-56 animate-fade-in rounded-[4px] border border-line bg-ivory p-2 shadow-[0_18px_40px_-24px_rgba(90,50,54,0.45)]">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                onClick={() => setOpen(false)}
                className="block rounded-[3px] px-4 py-2.5 transition-colors hover:bg-blush hover:text-mauve-deep"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
