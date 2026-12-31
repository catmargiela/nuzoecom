"use client";

import { useEffect, useRef, useState } from "react";

interface HeroVideoProps {
  src: string;
}

/**
 * Silent loop laid over the hero photo, which stays visible until the video plays (and for
 * good when it cannot). It starts by itself and pauses off screen; visitors who ask their
 * device for less motion get a still picture.
 */
export function HeroVideo({ src }: HeroVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.pause();
      return;
    }

    let isOnScreen = false;
    const start = () => {
      if (!isOnScreen) return;
      if (!video.paused) {
        // `autoPlay` can start it before React listens to its events.
        setHasStarted(true);
        return;
      }
      video.play().catch(() => {
        // Refused by some browsers (battery saver): the photo stays until the next attempt.
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      isOnScreen = entry?.isIntersecting ?? false;
      if (isOnScreen) start();
      else video.pause();
    });
    observer.observe(video);

    // New attempts after a refusal: back on the tab, or at the first tap.
    const listeners = new AbortController();
    document.addEventListener("visibilitychange", start, { signal: listeners.signal });
    document.addEventListener("pointerup", start, { signal: listeners.signal });
    return () => {
      observer.disconnect();
      listeners.abort();
    };
  }, []);

  return (
    <video
      ref={videoRef}
      src={src}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      onPlaying={() => setHasStarted(true)}
      className={`fade-edge absolute inset-0 size-full object-cover transition-opacity duration-1000 ${hasStarted ? "opacity-100" : "opacity-0"}`}
    />
  );
}
