import { z } from "zod";

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(2).max(60),
  country: z.string().trim().length(2).toUpperCase().default("PK"),
  timezone: z.string().trim().min(1).max(64).default("Asia/Karachi"),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
