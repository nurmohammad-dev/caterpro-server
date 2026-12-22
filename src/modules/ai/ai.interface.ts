export type TAiRecommendRequest = {
  message: string;
  eventType?: string;
  guestCount?: number;
  budgetPerPerson?: number;
  totalBudget?: number;
  category?: string;
};

export type TAiPackageCatalogItem = {
  packageId: string;
  name: string;
  description: string;
  categoryName: string;
  image: string;
  pricePerPerson: number;
  minGuests: number;
  businessName: string;
  additionalInfo: string;
  isFeatured: boolean;
  menuItemNames: string[];
  averageRating: number;
  reviewCount: number;
};

export type TAiModelRecommendationItem = {
  packageId: string;
  reason: string;
};

export type TAiModelOutput = {
  reply: string;
  recommendedPackages: TAiModelRecommendationItem[];
  followUpTips: string[];
};

export type TAiHydratedRecommendation = {
  packageId: string;
  name: string;
  categoryName: string;
  image: string;
  pricePerPerson: number;
  minGuests: number;
  businessName: string;
  isFeatured: boolean;
  menuItemNames: string[];
  averageRating: number;
  reviewCount: number;
  minimumOrderTotal: number;
  estimatedTotal: number | null;
  meetsMinGuests: boolean | null;
  withinBudget: boolean | null;
  reason: string;
};

export type TAiRecommendResult = {
  reply: string;
  recommendations: TAiHydratedRecommendation[];
  followUpTips: string[];
  model: string;
  consideredPackages: number;
};