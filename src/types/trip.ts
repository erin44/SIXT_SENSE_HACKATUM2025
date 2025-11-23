export interface TripContext {
  purpose: "business" | "holiday" | "family" | "other";
  vibe: "relaxed" | "tight" | "mixed";
  groupSize: number;
  hasKids: boolean;
  hasElderly: boolean;
  hasPets: boolean;
  luggage: {
    big: number;
    cabin: number;
    special: string[];
  };
  route: {
    type: "city" | "highway" | "mountain" | "beach" | "mixed";
    destinations: string[];
  };
  riskTolerance: "budget" | "balanced" | "premium";
  budgetLimit?: number;
}

export interface BundleRecommendation {
  bundleId: string;
  reasoning: string;
  confidence: number;
  upgradeSuggestions?: string[];
}
