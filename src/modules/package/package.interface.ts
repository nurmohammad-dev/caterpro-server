import type { ObjectId } from "mongodb";

export type TMenuItem = {
  id: string;
  name: string;
  description: string;
  category: string;
  image: string;
};

export type TPackage = {
  name: string;
  description: string;
  categoryId: ObjectId;
  categoryName: string;
  image: string;
  images: string[];
  pricePerPerson: number;
  minGuests: number;
  menuItems: TMenuItem[];
  additionalInfo: string;
  businessName: string;
  managerEmail: string;
  isAvailable: boolean;
  isFeatured: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type TPackageCreatePayload = Omit<TPackage, "createdAt" | "updatedAt">;


export type TPackageSortOption = "price_asc" | "price_desc" | "newest";

export type TPackageQuery = {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: TPackageSortOption;
  featured?: boolean;
  includeUnavailable?: boolean;
  managerEmail?: string;
  page: number;
  limit: number;
};