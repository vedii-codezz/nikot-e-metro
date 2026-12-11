import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { nearestQuery } from "../validation";
import { ApiError, apiError, withErrors } from "./errors";

const body = async (r: Response) => (await r.json()) as { error: { code: string; message: string; details: Record<string, unknown> } };

describe("apiError", () => {
  it.each([
    ["INVALID_INPUT", 400],
    ["OUT_OF_SERVICE_AREA", 422],
    ["NOT_FOUND", 404],
    ["NO_ROUTE", 404],
    ["INTERNAL", 500],
  ] as const)("%s → HTTP %i with the API.md shape", async (code, status) => {
    const r = apiError(code, "msg", { a: 1 });
    expect(r.status).toBe(status);
    expect(await body(r)).toEqual({ error: { code, message: "msg", details: { a: 1 } } });
  });

  it("defaults details to an empty object", async () => {
    expect((await body(apiError("NOT_FOUND", "x"))).error.details).toEqual({});
  });
});

describe("withErrors", () => {
  it("passes a normal Response through", async () => {
    expect((await withErrors(async () => Response.json({ ok: 1 }))).status).toBe(200);
  });

  it("turns a Zod failure into INVALID_INPUT with a stable code per issue (UI maps these to EN/BN later)", async () => {
    const r = await withErrors(async () => {
      nearestQuery.parse({ lat: "abc", lon: "88.3" });
      return Response.json({});
    });
    const { error } = await body(r);
    expect(r.status).toBe(400);
    expect(error.code).toBe("INVALID_INPUT");
    expect(error.details).toEqual({ issues: [{ path: "lat", code: "invalid_type" }] });
    expect(error.message).toMatch(/^lat: /);
  });

  it("turns an out-of-area point into 422 OUT_OF_SERVICE_AREA", async () => {
    const r = await withErrors(async () => {
      nearestQuery.parse({ lat: "10", lon: "10" });
      return Response.json({});
    });
    expect(r.status).toBe(422);
    expect((await body(r)).error.code).toBe("OUT_OF_SERVICE_AREA");
  });

  it("maps a thrown ApiError to its code", async () => {
    const r = await withErrors(async () => {
      throw new ApiError("NOT_FOUND", "no such station", { id: "stn-x" });
    });
    expect(r.status).toBe(404);
    expect(await body(r)).toEqual({ error: { code: "NOT_FOUND", message: "no such station", details: { id: "stn-x" } } });
  });

  it("hides unexpected errors behind INTERNAL and logs no message or input", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await withErrors(async () => {
      throw new Error("connect failed for lat=22.5 lon=88.3");
    });
    expect(r.status).toBe(500);
    expect(await body(r)).toEqual({ error: { code: "INTERNAL", message: "Unexpected error", details: {} } });
    expect(JSON.stringify(spy.mock.calls)).not.toContain("22.5");
    spy.mockRestore();
  });

  it("rethrows Next.js control-flow errors (prerender bail-out, redirects) instead of answering INTERNAL", async () => {
    for (const digest of ["NEXT_PRERENDER_INTERRUPTED", "DYNAMIC_SERVER_USAGE", "NEXT_REDIRECT;replace;/x;307;"]) {
      const signal = Object.assign(new Error("control flow"), { digest });
      await expect(withErrors(async () => { throw signal; })).rejects.toBe(signal);
    }
  });

  it("treats a plain ZodError the same way, including nested paths", async () => {
    const r = await withErrors(async () => {
      z.object({ origin: z.object({ id: z.string() }) }).parse({ origin: { id: 1 } });
      return Response.json({});
    });
    expect((await body(r)).error.details).toEqual({ issues: [{ path: "origin.id", code: "invalid_type" }] });
  });
});
