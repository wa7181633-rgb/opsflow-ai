import { describe, expect, it } from "vitest";
import { createAuditSchema, createFindingSchema } from "./audit";

describe("createAuditSchema", () => {
  it("accepts a valid internal audit", () => {
    const result = createAuditSchema.safeParse({
      title: "Warehouse process audit",
      auditType: "internal",
      department: "Stores",
      auditDate: "2026-12-01",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a short title and unsupported audit type", () => {
    const result = createAuditSchema.safeParse({
      title: "x",
      auditType: "financial",
    });
    expect(result.success).toBe(false);
  });

  it("accepts an audit without optional date or department", () => {
    const result = createAuditSchema.safeParse({
      title: "Supplier audit",
      auditType: "supplier",
    });
    expect(result.success).toBe(true);
  });
});

describe("createFindingSchema", () => {
  it("accepts a valid finding", () => {
    const result = createFindingSchema.safeParse({
      auditId: "a2d3e8c0-0a6e-4d34-9d0a-6e3a72d0c4a1",
      title: "Missing traceability record",
      description: "The sampled material could not be traced to the receiving record.",
      severity: "major",
      department: "Warehouse",
      dueDate: "2026-12-15",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid UUID, short description and invalid severity", () => {
    const result = createFindingSchema.safeParse({
      auditId: "not-a-uuid",
      title: "Finding",
      description: "Short",
      severity: "urgent",
    });
    expect(result.success).toBe(false);
  });
});
