export type TCategoryPayload = {
  name: string;
  description: string;
  image?: string;
};

export type TCategory = {
  name: string;
  description: string;
  image: string;
  createdAt: Date;
  updatedAt: Date;
};