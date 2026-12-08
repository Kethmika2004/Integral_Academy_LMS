import { expect, it } from "vitest";
import { velocity, displacement, isFirstReturn } from "@/lib/motion";
it("distinguishes the turn at two seconds from the first return at four", () => {
  expect(velocity(2)).toBe(0);
  expect(displacement(2)).toBe(2);
  expect(isFirstReturn(2)).toBe(false);
  expect(isFirstReturn(0)).toBe(false);
  expect(displacement(4)).toBe(0);
  expect(isFirstReturn(4)).toBe(true);
});
