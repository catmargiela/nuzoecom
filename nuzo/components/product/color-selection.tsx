"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { ColorId } from "@/lib/catalog/types";

interface ColorSelection {
  colorId: ColorId;
  setColorId: (colorId: ColorId) => void;
}

const ColorSelectionContext = createContext<ColorSelection | null>(null);

interface ColorSelectionProviderProps {
  initialColorId: ColorId;
  children: ReactNode;
}

/** Shares the picked colour between the colour swatches and the photo gallery. */
export function ColorSelectionProvider({ initialColorId, children }: ColorSelectionProviderProps) {
  const [colorId, setColorId] = useState<ColorId>(initialColorId);
  const value = useMemo(() => ({ colorId, setColorId }), [colorId]);
  return <ColorSelectionContext value={value}>{children}</ColorSelectionContext>;
}

export function useColorSelection(): ColorSelection {
  const selection = useContext(ColorSelectionContext);
  if (!selection) throw new Error("useColorSelection must be used inside a ColorSelectionProvider.");
  return selection;
}
