import { z } from "zod";

export const createAuditSchema = z.object({
  title: z.string().trim().min(3).max(200),
  auditType: z.enum(["internal", "external", "supplier", "process"]),
  department: z.string().trim().max(120).optional().default(""),
  auditDate: z.string().date().optional().or(z.literal("")),
});

export const createFindingSchema = z.object({
  auditId: z.string().uuid(),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(5000),
  severity: z.enum(["critical", "major", "minor", "observation"]),
  department: z.string().trim().max(120).optional().default(""),
  dueDate: z.string().date().optional().or(z.literal("")),
});
