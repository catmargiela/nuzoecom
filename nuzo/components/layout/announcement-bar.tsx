"use client";

import { useEffect, useState } from "react";
import { SITE } from "@/lib/site";
import { ChevronLeftIcon, ChevronRightIcon } from "../ui/icons";

const MESSAGES = SITE.announcements;
const ROTATION_MS = 6000;

export function AnnouncementBar() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // Once the visitor navigates by hand (the only control on touch screens), rotation stops for good.
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    if (paused || stopped || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % MESSAGES.length),
      ROTATION_MS,
    );
    return () => window.clearInterval(timer);
  }, [paused, stopped]);

  const step = (offset: number): void => {
    setStopped(true);
    setIndex((current) => (current + offset + MESSAGES.length) % MESSAGES.length);
  };

  const arrowClass =
    "inline-flex size-10 items-center justify-center text-xl text-ivory/90 transition-colors hover:text-ivory";

  return (
    <div
      role="region"
      aria-label="Informations"
      className="bg-mauve text-ivory"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="mx-auto flex h-10 max-w-7xl items-center justify-between px-2 sm:px-6">
        <button type="button" aria-label="Message précédent" onClick={() => step(-1)} className={arrowClass}>
          <ChevronLeftIcon />
        </button>
        <p key={index} className="animate-fade-in text-center text-[0.95rem] tracking-wide sm:text-base">
          {MESSAGES[index]}
        </p>
        <button type="button" aria-label="Message suivant" onClick={() => step(1)} className={arrowClass}>
          <ChevronRightIcon />
        </button>
      </div>
    </div>
  );
}
