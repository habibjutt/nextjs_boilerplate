"use client";

import { createContext, useContext } from "react";
import type { SiteSettings } from "@/lib/site-settings-shared";

const SiteSettingsContext = createContext<Partial<SiteSettings>>({});

export function SiteSettingsProvider({
  settings,
  children,
}: {
  settings: SiteSettings;
  children: React.ReactNode;
}) {
  return <SiteSettingsContext.Provider value={settings}>{children}</SiteSettingsContext.Provider>;
}

export const useSiteSettings = () => useContext(SiteSettingsContext);
