// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { PinFallback } from "./pin-fallback";

it("is a 24 px accent dot with a 3 px white ring, and decoration only", () => {
  const dot = render(<PinFallback />).container.querySelector("span")!;
  expect(dot.getAttribute("aria-hidden")).toBe("true");
  expect(dot.className).toContain("h-6 w-6");
  expect(dot.className).toContain("bg-accent");
  expect(dot.className).toContain("ring-[3px] ring-white");
});
