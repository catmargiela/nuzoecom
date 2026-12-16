"use client";

import { useEffect, useRef, type ReactNode } from "react";

type SheetSide = "left" | "right" | "top";

const SIDE_CLASSES: Readonly<Record<SheetSide, string>> = {
  right:
    "inset-y-0 right-0 left-auto h-dvh max-h-none w-full max-w-md overflow-hidden animate-sheet-right",
  left: "inset-y-0 left-0 right-auto h-dvh max-h-none w-[88vw] max-w-sm overflow-hidden animate-sheet-left",
  // Search panel: grows with its results, scrolls once it reaches the viewport height.
  top: "inset-x-0 top-0 bottom-auto max-h-dvh w-full max-w-none overflow-y-auto overscroll-contain animate-sheet-top",
};

interface SheetProps {
  open: boolean;
  onClose: () => void;
  side: SheetSide;
  label: string;
  children: ReactNode;
}

/**
 * Side panel built on the native modal <dialog>: focus trap, Escape key and
 * inert background come from the browser. Clicking the backdrop closes it.
 */
export function Sheet({ open, onClose, side, label, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`fixed m-0 bg-transparent p-0 text-ink backdrop:bg-ink/35 backdrop:backdrop-blur-[2px] backdrop:animate-fade-in ${SIDE_CLASSES[side]}`}
    >
      {children}
    </dialog>
  );
}
