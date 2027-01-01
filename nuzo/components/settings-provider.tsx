"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_SETTINGS, type ShopSettings } from "@/lib/settings/types";

const SettingsContext = createContext<ShopSettings>(DEFAULT_SETTINGS);

interface SettingsProviderProps {
  settings: ShopSettings;
  children: ReactNode;
}

export function SettingsProvider({ settings, children }: SettingsProviderProps) {
  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
}

/** The shop's settings in client components; server ones call getShopSettings(). */
export const useShopSettings = (): ShopSettings => useContext(SettingsContext);
