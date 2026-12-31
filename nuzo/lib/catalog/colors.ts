import type { ColorId, ColorOption } from "./types";

export const COLORS: Readonly<Record<ColorId, ColorOption>> = {
  rose: { id: "rose", name: "Rose poudré", hex: "#B37770" },
  sable: { id: "sable", name: "Sable", hex: "#D5B39A" },
  ivoire: { id: "ivoire", name: "Ivoire", hex: "#FCF4F0" },
  leopard: { id: "leopard", name: "Léopard", hex: "#7A5A3C" },
  peluche: { id: "peluche", name: "Rose peluche", hex: "#E8A0AC" },
  beige: { id: "beige", name: "Beige", hex: "#E9DCC3" },
  blanc: { id: "blanc", name: "Blanc", hex: "#FFFFFF" },
  gris: { id: "gris", name: "Gris", hex: "#A8A9A6" },
  noir: { id: "noir", name: "Noir", hex: "#2A2A2A" },
};

export function isColorId(value: unknown): value is ColorId {
  return typeof value === "string" && Object.hasOwn(COLORS, value);
}
