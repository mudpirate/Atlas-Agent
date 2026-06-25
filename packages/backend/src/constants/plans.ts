export const PLAN_FEATURES = {
  STARTER: {
    maxCustomersPerMonth: 200,
    maxWebResources: 10,
    maxDocuments: 20,
    analytics: "standard",
  },

  PRO: {
    maxCustomersPerMonth: Infinity,
    maxWebResources: Infinity,
    maxDocuments: Infinity,
    analytics: "advanced",
  },
} as const;
