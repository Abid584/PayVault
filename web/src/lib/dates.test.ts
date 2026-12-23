import { describe, expect, it } from "vitest";
import { karachiDate, karachiMonth, startOfMonth, startOfToday } from "./dates";

// 19:30 UTC on 31 December is already 00:30 on 1 January in Pakistan.
const lateNight = new Date("2026-12-31T19:30:00Z");

describe("dates in Asia/Karachi", () => {
  it("uses the Pakistani day and month", () => {
    expect(karachiDate(lateNight)).toBe("2027-01-01");
    expect(karachiMonth(lateNight)).toBe("2027-01-01");
  });
  it("starts the day and month at Pakistani midnight", () => {
    expect(startOfToday(lateNight).toISOString()).toBe("2026-12-31T19:00:00.000Z");
    expect(startOfMonth(new Date("2026-12-24T10:00:00Z")).toISOString()).toBe("2026-11-30T19:00:00.000Z");
  });
});
