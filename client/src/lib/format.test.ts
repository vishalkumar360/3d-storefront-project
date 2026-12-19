import { describe, expect, it } from "vitest";
import { money, money2 } from "./format";

describe("Indian currency formatting", () => {
  it("formats paise as rupees with Indian digit grouping", () => {
    const amount = 17_390 * 100;
    expect(money(amount)).toBe("₹17,390");
    expect(money2(amount)).toBe("₹17,390.00");
  });
});
