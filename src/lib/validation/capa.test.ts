import { describe, expect, it } from "vitest";
import { createCapaSchema, reviewCapaSchema, updateCapaSchema } from "./capa";

describe("CAPA assignment validation", () => {
  const assignee = "a2d3e8c0-0a6e-4d34-9d0a-6e3a72d0c4a1";
  const reviewer = "b2d3e8c0-0a6e-4d34-9d0a-6e3a72d0c4a2";
  const finding = "c2d3e8c0-0a6e-4d34-9d0a-6e3a72d0c4a3";

  it("accepts a valid assignment with independent reviewer", () => {
    expect(createCapaSchema.safeParse({
      findingId: finding,
      assigneeId: assignee,
      reviewerId: reviewer,
      targetDate: "2026-12-20",
    }).success).toBe(true);
  });

  it("rejects assigning the same person as owner and reviewer", () => {
    expect(createCapaSchema.safeParse({
      findingId: finding,
      assigneeId: assignee,
      reviewerId: assignee,
    }).success).toBe(false);
  });
});

describe("CAPA action validation", () => {
  it("requires root cause, correction and corrective action", () => {
    expect(updateCapaSchema.safeParse({
      capaId: "d2d3e8c0-0a6e-4d34-9d0a-6e3a72d0c4a4",
      rootCause: "No defined receiving verification process",
      correction: "Inspect the affected receipt and record the result",
      correctiveAction: "Introduce a mandatory receiving verification checklist",
      preventiveAction: "",
    }).success).toBe(true);
  });

  it("accepts only approved or rejected review decisions with notes", () => {
    expect(reviewCapaSchema.safeParse({
      capaId: "d2d3e8c0-0a6e-4d34-9d0a-6e3a72d0c4a4",
      decision: "approved",
      notes: "Evidence reviewed and effectiveness confirmed.",
    }).success).toBe(true);
    expect(reviewCapaSchema.safeParse({
      capaId: "d2d3e8c0-0a6e-4d34-9d0a-6e3a72d0c4a4",
      decision: "maybe",
      notes: "OK",
    }).success).toBe(false);
  });
});
