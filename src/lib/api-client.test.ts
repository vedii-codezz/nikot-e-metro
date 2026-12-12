import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiFailure, callApi, errorMessageKey } from "./api-client";

const respond = (status: number, body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
afterEach(() => vi.unstubAllGlobals());

describe("callApi", () => {
  it("returns the JSON body on success", async () => {
    respond(200, { ok: 1 });
    expect(await callApi("/x")).toEqual({ ok: 1 });
  });
  it("throws ApiFailure with the stable error code from the API", async () => {
    respond(404, { error: { code: "NO_ROUTE", message: "m", details: {} } });
    await expect(callApi("/x")).rejects.toMatchObject({ code: "NO_ROUTE" });
  });
  it("uses INTERNAL when the error body is not the API shape, NETWORK when fetch itself fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { status: 502 })));
    await expect(callApi("/x")).rejects.toMatchObject({ code: "INTERNAL" });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    await expect(callApi("/x")).rejects.toBeInstanceOf(ApiFailure);
    await expect(callApi("/x")).rejects.toMatchObject({ code: "NETWORK" });
  });
});

describe("callApi time limit", () => {
  it("gives every request 8 s unless the caller sets its own, and reports a stalled body as NETWORK", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    await callApi("/x");
    expect(timeout).toHaveBeenCalledWith(8000);
    expect((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].signal).toBe(timeout.mock.results[0].value);
    const own = new AbortController().signal;
    await callApi("/x", { signal: own });
    expect((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].signal).toBe(own);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: () => Promise.reject(new DOMException("late", "TimeoutError")) })));
    await expect(callApi("/x")).rejects.toMatchObject({ code: "NETWORK" });
    timeout.mockRestore();
  });
});

describe("errorMessageKey", () => {
  it("maps every API code to a dictionary key, unknown codes to the generic one", () => {
    for (const code of ["INVALID_INPUT", "OUT_OF_SERVICE_AREA", "NOT_FOUND", "NO_ROUTE", "INTERNAL", "NETWORK"]) expect(errorMessageKey(code)).toBe(code);
    expect(errorMessageKey("SOMETHING_NEW")).toBe("INTERNAL");
  });
});
