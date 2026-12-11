"use client";

import { useCallback, useState } from "react";
import { locate, type LocateResult } from "./locate";

export type GeoState = { status: "idle" | "loading" } | LocateResult;

/** `request()` must run from a user action or page load the user chose; it never retries by itself. */
export function useGeolocation() {
  const [state, setState] = useState<GeoState>({ status: "idle" });
  const request = useCallback(async () => {
    setState({ status: "loading" });
    setState(await locate(typeof navigator === "undefined" ? undefined : navigator.geolocation));
  }, []);
  return { state, request };
}
