import { z } from "zod";

export const createCapaSchema = z.object({
  findingId: z.string().uuid(),
  assigneeId: z.string().uuid(),
  reviewerId: z.string().uuid(),
  targetDate: z.string().date().optional().or(z.literal("")),
}).refine((v) => v.assigneeId !== v.reviewerId, {
  message: "Assignee and reviewer must be different",
  path: ["reviewerId"],
});

export const updateCapaSchema = z.object({
  capaId: z.string().uuid(),
  rootCause: z.string().trim().min(5).max(5000),
  correction: z.string().trim().min(5).max(5000),
  correctiveAction: z.string().trim().min(5).max(5000),
  preventiveAction: z.string().trim().max(5000).optional().default(""),
});

export const reviewCapaSchema = z.object({
  capaId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  notes: z.string().trim().min(5).max(5000),
});
