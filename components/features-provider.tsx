"use client";

import { createContext, useContext } from "react";

// Client components cannot read server-only env vars or the database, so the root layout passes in the switches they need.
export type ClientFeatures = { billing: boolean; blog: boolean; newsletter: boolean; organizations: boolean };

const FeaturesContext = createContext<ClientFeatures>({ billing: true, blog: true, newsletter: true, organizations: true });

export const FeaturesProvider = ({ features, children }: { features: ClientFeatures; children: React.ReactNode }) => (
  <FeaturesContext.Provider value={features}>{children}</FeaturesContext.Provider>
);

/** billing is false when Stripe is off, blog, newsletter and organizations are false when switched off (env or admin): hide the links and forms. */
export const useFeatures = () => useContext(FeaturesContext);
