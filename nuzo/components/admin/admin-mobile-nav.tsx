"use client";

import { useState } from "react";
import { CloseIcon, MenuIcon } from "../ui/icons";
import { Sheet } from "../ui/sheet";
import { AdminNav, type MenuCounters } from "./admin-nav";

interface AdminMobileNavProps {
  counters: MenuCounters | null;
}

/** Burger menu of the back office, below the lg breakpoint. */
export function AdminMobileNav({ counters }: AdminMobileNavProps) {
  const [open, setOpen] = useState(false);
  const close = (): void => setOpen(false);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label="Ouvrir le menu du back-office"
        onClick={() => setOpen(true)}
        className="inline-flex size-11 items-center justify-center rounded-lg text-2xl hover:bg-white/10 focus-visible:outline-white focus-visible:-outline-offset-2"
      >
        <MenuIcon />
      </button>
      <Sheet open={open} onClose={close} side="left" label="Menu du back-office">
        <div className="flex h-full flex-col bg-[#ebebeb]">
          <div className="flex items-center justify-between py-2 pr-2 pl-5">
            <p className="font-semibold">NUZO</p>
            <button type="button" aria-label="Fermer le menu" onClick={close} className="inline-flex size-11 items-center justify-center rounded-lg text-xl hover:bg-black/5">
              <CloseIcon />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <AdminNav counters={counters} onNavigate={close} />
          </div>
        </div>
      </Sheet>
    </div>
  );
}
