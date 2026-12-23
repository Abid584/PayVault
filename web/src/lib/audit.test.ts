import { describe, expect, it } from "vitest";
import { auditFields, auditSummary } from "./audit";

describe("audit summaries", () => {
  it("names what changed, ignoring updated_at", () => {
    const row = {
      action: "UPDATE" as const,
      old_data: { status: "active", balance: "1.00", updated_at: "a" },
      new_data: { status: "frozen", balance: "1.00", updated_at: "b" },
    };
    expect(auditSummary(row)).toBe("status: active → frozen");
    expect(auditFields(row).find((f) => f.field === "balance")?.changed).toBe(false);
  });

  it("describes new rows", () => {
    const row = { action: "INSERT" as const, old_data: null, new_data: { full_name: "Sara" } };
    expect(auditSummary(row)).toBe("New row: Sara");
    expect(auditFields(row)[0].changed).toBe(false);
  });
});
