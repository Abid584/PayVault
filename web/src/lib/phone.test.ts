import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone } from "./phone";

describe("phone", () => {
  it.each(["03001234567", "0300-1234567", "+92 300 1234567", "00923001234567", "923001234567"])(
    "normalizes %j",
    (input) => expect(normalizePhone(input)).toBe("03001234567"),
  );
  it.each(["12345", "02135123456", "030012345678", ""])("rejects %j", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
  it("formats", () => expect(formatPhone("03001234567")).toBe("0300 1234567"));
});
