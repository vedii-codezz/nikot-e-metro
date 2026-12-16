import { describe, expect, it } from "vitest";
import { decideView, trackFps, watchFrames } from "./fallback";

const fine = { wants3d: true, manual: false, webgl: true, reducedMotion: false, tooSlow: false };

describe("decideView", () => {
  it("stays on the 2D map until 3D is asked for", () => {
    expect(decideView({ ...fine, wants3d: false })).toEqual({ view: "2d", autoCamera: false, reason: null });
  });
  it("shows 3D with camera motion when nothing stands in the way", () => {
    expect(decideView(fine)).toEqual({ view: "3d", autoCamera: true, reason: null });
  });
  it.each([["no_webgl", { webgl: false }], ["reduced_motion", { reducedMotion: true }], ["slow", { tooSlow: true }]] as const)("falls back to 2D: %s", (reason, over) => {
    expect(decideView({ ...fine, ...over })).toEqual({ view: "2d", autoCamera: false, reason });
  });
  it("lets the user switch to 3D anyway, without camera motion under reduced motion", () => {
    expect(decideView({ ...fine, manual: true, reducedMotion: true })).toEqual({ view: "3d", autoCamera: false, reason: null });
    expect(decideView({ ...fine, manual: true, tooSlow: true })).toEqual({ view: "3d", autoCamera: false, reason: null });
  });
  it("never shows 3D without WebGL, even by hand", () => {
    expect(decideView({ ...fine, manual: true, webgl: false })).toMatchObject({ view: "2d", reason: "no_webgl" });
  });
});

describe("trackFps", () => {
  const run = (samples: [fps: number, atMs: number][]) => samples.reduce((s, [fps, at]) => trackFps(s.slowSinceMs, fps, at), trackFps(null, 60, 0));

  it("is too slow only after 2 s below 30 fps without a break", () => {
    expect(run([[20, 1000], [20, 2999]]).tooSlow).toBe(false);
    expect(run([[20, 1000], [20, 3000]]).tooSlow).toBe(true);
  });
  it("starts again after one good sample", () => {
    expect(run([[20, 1000], [30, 2000], [20, 2500], [20, 4000]]).tooSlow).toBe(false);
  });
});

describe("watchFrames", () => {
  // A hand-cranked requestAnimationFrame: `run` delivers frames `dt` ms apart.
  function setup(idle = () => false) {
    let next: ((ms: number) => void) | null = null;
    let now = 0;
    let slow = 0;
    const stop = watchFrames({ raf: (cb) => ((next = cb), 1), caf: () => (next = null), idle }, () => slow++);
    const run = (dt: number, frames: number) => {
      for (let i = 0; i < frames && next; i++) {
        const cb = next as (ms: number) => void;
        next = null;
        cb((now += dt));
      }
    };
    return { run, stop, slow: () => slow };
  }

  it("reports once after 2 s of frames under 30 fps, then stops", () => {
    const w = setup();
    w.run(50, 40);
    expect(w.slow()).toBe(0); // 1.95 s
    w.run(50, 100);
    expect(w.slow()).toBe(1);
  });
  it("accepts a steady 30 fps, and a single long gap", () => {
    const w = setup();
    w.run(33.4, 200);
    w.run(5000, 1);
    w.run(16, 200);
    expect(w.slow()).toBe(0);
  });
  it("ignores frames while idle (hidden tab, or nothing drawn yet)", () => {
    const w = setup(() => true);
    w.run(100, 100);
    expect(w.slow()).toBe(0);
  });
  it("takes another floor for the avatar sprite", () => {
    let next: ((ms: number) => void) | null = null;
    let slow = 0;
    watchFrames({ raf: (cb) => ((next = cb), 1), caf: () => {}, idle: () => false }, () => slow++, 20);
    const run = (dt: number, from: number) => { for (let i = 0; i < 200 && slow === 0; i++) (next as unknown as (ms: number) => void)(from + i * dt); };
    run(40, 0); // 25 fps
    expect(slow).toBe(0);
    run(100, 10_000); // 10 fps
    expect(slow).toBe(1);
  });
  it("can be stopped", () => {
    const w = setup();
    w.stop();
    w.run(100, 100);
    expect(w.slow()).toBe(0);
  });
});
