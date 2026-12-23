"use client";

import { createContext, useContext } from "react";

// Client components cannot read server-only env vars, so the root layout passes in the switches they need.
export type ClientFeatures = { billing: boolean; blog: boolean };

const FeaturesContext = createContext<ClientFeatures>({ billing: true, blog: true });

export const FeaturesProvider = ({ features, children }: { features: ClientFeatures; children: React.ReactNode }) => (
  <FeaturesContext.Provider value={features}>{children}</FeaturesContext.Provider>
);

/** billing is false when Stripe is off, blog is false when FEATURE_BLOG="false": hide the links. */
export const useFeatures = () => useContext(FeaturesContext);
