// @vitest-environment jsdom
import { BufferGeometry } from "three";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG } from "@/lib/avatar/config";

const renders = vi.hoisted(() => ({ count: 0, disposed: 0 }));
vi.mock("three", async (actual) => ({
  ...(await actual<typeof import("three")>()),
  WebGLRenderer: class {
    domElement = document.createElement("canvas");
    setPixelRatio() {}
    setSize() {}
    render() { renders.count++; }
    dispose() { renders.disposed++; }
    forceContextLoss() {}
  },
}));
const { createAvatarScene } = await import("./avatar-scene");
afterEach(() => vi.restoreAllMocks());

it("renders only when asked, frees each old mesh, and leaves nothing behind", () => {
  const freed = vi.spyOn(BufferGeometry.prototype, "dispose");
  const host = document.createElement("div");
  const scene = createAvatarScene(host);
  expect(host.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
  scene.draw(DEFAULT_CONFIG, 0);
  const afterFirst = freed.mock.calls.length;
  scene.draw(DEFAULT_CONFIG, 1); // only turned: the mesh is kept
  expect(freed.mock.calls.length).toBe(afterFirst);
  scene.draw({ ...DEFAULT_CONFIG, accessory: "bag" }, 1);
  expect(freed.mock.calls.length).toBeGreaterThan(afterFirst);
  expect(renders.count).toBe(3);
  scene.dispose();
  expect([host.childElementCount, renders.disposed]).toEqual([0, 1]);
});
