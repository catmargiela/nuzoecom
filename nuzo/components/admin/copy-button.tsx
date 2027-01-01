"use client";

import { useState } from "react";

interface CopyButtonProps {
  text: string;
  /** What is copied, for screen readers: "l’adresse". */
  what: string;
}

export function CopyButton({ text, what }: CopyButtonProps) {
  const [label, setLabel] = useState("Copier");
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Copié");
    } catch {
      setLabel("Copie impossible");
    }
    window.setTimeout(() => setLabel("Copier"), 2000);
  };
  return (
    <button type="button" onClick={() => void copy()} className="cursor-pointer text-mauve-deep underline underline-offset-4 hover:text-ink">
      <span aria-live="polite">{label}</span>
      <span className="sr-only"> {what}</span>
    </button>
  );
}
