"use client";

import { createContext, useContext } from "react";

// Client components cannot read STRIPE_SECRET_KEY, so the root layout passes in whether billing is on.
const BillingContext = createContext(true);

export const BillingProvider = ({ enabled, children }: { enabled: boolean; children: React.ReactNode }) => (
  <BillingContext.Provider value={enabled}>{children}</BillingContext.Provider>
);

/** False when Stripe is off: hide links to /billing. */
export const useBillingEnabled = () => useContext(BillingContext);
