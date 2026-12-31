"use client";

import { useEffect, useState } from "react";
import { SITE } from "@/lib/site";

const MESSAGES = SITE.announcements;
/** Each message stays this long before the next one slides in. */
const ROTATION_MS = 10_000;
const SLIDE_MS = 800;
// The first message repeated at the end: sliding onto it looks like a loop, then the
// strip jumps back to the real first one without animation.
const SLIDES = [...MESSAGES, MESSAGES[0]];

export function AnnouncementBar() {
  const [position, setPosition] = useState(0);
  const [animated, setAnimated] = useState(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    // With reduced motion, messages still change but without sliding.
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setInterval(() => {
      setAnimated(!reduceMotion);
      setPosition((current) => (reduceMotion ? (current + 1) % MESSAGES.length : current + 1));
    }, ROTATION_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  const onSlideEnd = (): void => {
    if (position < MESSAGES.length) return;
    setAnimated(false);
    setPosition(0);
  };

  return (
    <div
      data-site-chrome
      role="region"
      aria-label="Informations"
      className="bg-mauve text-ivory"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mx-auto h-10 max-w-7xl overflow-hidden">
        <div
          className="flex h-full"
          onTransitionEnd={onSlideEnd}
          style={{
            transform: `translateX(-${position * 100}%)`,
            transition: animated ? `transform ${SLIDE_MS}ms cubic-bezier(0.65, 0, 0.35, 1)` : "none",
          }}
        >
          {SLIDES.map((message, slide) => (
            <p
              key={slide}
              aria-hidden={slide !== position}
              className="flex w-full shrink-0 items-center justify-center px-4 text-center text-[0.95rem] tracking-wide sm:text-base"
            >
              {message}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
