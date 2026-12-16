import type { ColorId, ColorOption } from "./types";

export const COLORS: Readonly<Record<ColorId, ColorOption>> = {
  rose: { id: "rose", name: "Rose poudré", hex: "#B37770" },
  sable: { id: "sable", name: "Sable", hex: "#D5B39A" },
  ivoire: { id: "ivoire", name: "Ivoire", hex: "#FCF4F0" },
  leopard: { id: "leopard", name: "Léopard", hex: "#7A5A3C" },
  peluche: { id: "peluche", name: "Rose peluche", hex: "#E8A0AC" },
};

export function isColorId(value: unknown): value is ColorId {
  return typeof value === "string" && Object.hasOwn(COLORS, value);
}
