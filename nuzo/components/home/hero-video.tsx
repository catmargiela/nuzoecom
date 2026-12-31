"use client";

import { useEffect, useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "../ui/icons";

interface HeroVideoProps {
  src: string;
}

/**
 * Silent loop laid over the hero photo, which stays visible until the video plays (and for
 * good when it cannot). It starts by itself, pauses off screen, and visitors who ask for less
 * motion get a still picture until they press play.
 */
export function HeroVideo({ src }: HeroVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  /** The visitor's own choice; null until they use the button. */
  const [choice, setChoice] = useState<"play" | "pause" | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  function markPlaying() {
    setHasStarted(true);
    setIsPlaying(true);
  }

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const prefersStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shouldPlay = choice === "play" || (choice === null && !prefersStill);
    if (!shouldPlay) {
      video.pause();
      return;
    }

    let isOnScreen = false;
    const start = () => {
      if (!isOnScreen) return;
      if (!video.paused) {
        // `autoPlay` can start it before React listens to its events.
        markPlaying();
        return;
      }
      // Refused by some browsers (battery saver): the photo stays until the next attempt.
      video.play().catch(() => setIsPlaying(false));
    };
    const observer = new IntersectionObserver(([entry]) => {
      isOnScreen = entry?.isIntersecting ?? false;
      if (isOnScreen) start();
      else video.pause();
    });
    observer.observe(video);

    // New attempts after a refusal: back on the tab, or at the first tap (the button handles its own).
    const listeners = new AbortController();
    const { signal } = listeners;
    document.addEventListener("visibilitychange", start, { signal });
    document.addEventListener(
      "pointerup",
      (event) => {
        if (!buttonRef.current?.contains(event.target instanceof Node ? event.target : null)) start();
      },
      { signal },
    );
    return () => {
      observer.disconnect();
      listeners.abort();
    };
  }, [choice]);

  function toggle() {
    setChoice(isPlaying ? "pause" : "play");
    if (!isPlaying) videoRef.current?.play().catch(() => setIsPlaying(false));
  }

  return (
    <>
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
        onPlaying={markPlaying}
        onPause={() => setIsPlaying(false)}
        className={`fade-edge absolute inset-0 size-full object-cover transition-opacity duration-1000 ${hasStarted ? "opacity-100" : "opacity-0"}`}
      />
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={isPlaying ? "Mettre la vidéo en pause" : "Lire la vidéo"}
        className="absolute right-4 bottom-14 z-10 grid size-11 place-items-center rounded-full bg-ivory/70 text-lg text-ink backdrop-blur-sm transition-colors hover:bg-ivory lg:right-6 lg:bottom-6"
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </button>
    </>
  );
}
