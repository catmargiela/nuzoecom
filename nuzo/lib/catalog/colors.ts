import type { CodeColor } from "./code-types";

export const COLORS: Readonly<Record<CodeColor, { readonly name: string; readonly hex: string }>> = {
  rose: { name: "Rose poudré", hex: "#B37770" },
  sable: { name: "Sable", hex: "#D5B39A" },
  ivoire: { name: "Ivoire", hex: "#FCF4F0" },
  leopard: { name: "Léopard", hex: "#7A5A3C" },
  peluche: { name: "Rose peluche", hex: "#E8A0AC" },
  beige: { name: "Beige", hex: "#E9DCC3" },
  blanc: { name: "Blanc", hex: "#FFFFFF" },
  gris: { name: "Gris", hex: "#A8A9A6" },
  noir: { name: "Noir", hex: "#2A2A2A" },
};
