import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Favicon files follow the Next.js file convention (src/app/icon.svg, icon.png, favicon.ico) and use the Monsoon Green tokens.
describe("favicon", () => {
  it("svg uses the primary green and the accent from DESIGN §2", () => {
    const svg = readFileSync("src/app/icon.svg", "utf8");
    expect(svg).toContain('viewBox="0 0 32 32"');
    expect(svg.toLowerCase()).toContain("#2f5d50");
    expect(svg.toLowerCase()).toContain("#dd6c4e");
  });
  it("png is 32 x 32", () => {
    const png = readFileSync("src/app/icon.png");
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([32, 32]);
  });
  it.each([192, 512])("the install icon is %i px", (size) => {
    const png = readFileSync(`public/icon-${size}.png`);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
  });
  it("the manifest starts at / and lists both install icons", async () => {
    const m = (await import("./manifest")).default();
    expect(m).toMatchObject({ start_url: "/", display: "standalone" });
    expect(m.icons?.map((i) => i.src)).toEqual(["/icon-192.png", "/icon-512.png"]);
  });
  it("favicon.ico exists so /favicon.ico stops answering 404", () => {
    const ico = readFileSync("src/app/favicon.ico");
    expect([ico[0], ico[1], ico[2], ico[3]]).toEqual([0, 0, 1, 0]);
  });
});
