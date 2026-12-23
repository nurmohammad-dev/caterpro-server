import type { TUserRole } from "../../middlewares/auth.js";

export type TUserQuery = {
  search?: string;
  role?: TUserRole;
  isActive?: boolean;
  page: number;
  limit: number;
};

export type TUpdateProfilePayload = {
  name?: string;
  image?: string;
  contactNumber?: string;
  address?: string;
  businessName?: string;
  description?: string;
  businessImage?: string;
};