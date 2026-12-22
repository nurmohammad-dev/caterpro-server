import type { TUserRole } from "../../middlewares/auth.js";

export type TUserQuery = {
  search?: string;
  role?: TUserRole;
  page: number;
  limit: number;
};

export type TUpdateProfilePayload = {
  name?: string;
  image?: string;
};