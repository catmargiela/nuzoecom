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
    <button type="button" onClick={() => void copy()} className="cursor-pointer text-[#005bd3] underline-offset-2 hover:underline">
      <span aria-live="polite">{label}</span>
      <span className="sr-only"> {what}</span>
    </button>
  );
}
