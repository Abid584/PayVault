import { describe, expect, it } from "vitest";
import { addMoney, compareMoney, formatMoney, fromPaisa, parseAmount, subtractMoney, toPaisa } from "./money";

describe("money", () => {
  it("adds without float errors", () => {
    expect(addMoney("0.10", "0.20")).toBe("0.30");
  });
  it("stays exact beyond the float range", () => {
    expect(addMoney("9999999999999999.99", "0.01")).toBe("10000000000000000.00");
  });
  it("handles negative results", () => {
    expect(subtractMoney("1.00", "1.05")).toBe("-0.05");
    expect(fromPaisa(toPaisa("-133800.00"))).toBe("-133800.00");
  });
  it("compares by value, not by text", () => {
    expect(compareMoney("9.00", "10.00")).toBe(-1);
    expect(compareMoney("10", "10.00")).toBe(0);
  });
  it("reads typed amounts", () => {
    expect(parseAmount(" 1,250 ")).toBe("1250.00");
    expect(parseAmount("0.5")).toBe("0.50");
  });
  it.each(["10.005", "0", "0.00", "-5", "abc", "", "1.", "1e3", "NaN"])("rejects %j", (input) => {
    expect(parseAmount(input)).toBeNull();
  });
  it("formats", () => {
    expect(formatMoney("1250")).toBe("Rs\u00a01,250.00");
  });
});
