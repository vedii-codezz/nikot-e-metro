"use client";

import { useEffect, useRef, useState } from "react";
import { ApiFailure } from "./api-client";

type Result<T> = { id: string; data?: T; code?: string };

/** Runs `run` when `key` changes (null = wait). Loading is derived, not set, so there is no state update inside the effect body. */
export function useApiRequest<T>(key: string | null, run: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  const id = `${key}#${attempt}`;
  useEffect(() => {
    if (key === null) return;
    let live = true;
    latest.current().then(
      (data) => live && setResult({ id, data }),
      (e) => live && setResult({ id, code: e instanceof ApiFailure ? e.code : "INTERNAL" }),
    );
    return () => {
      live = false;
    };
  }, [key, id]);
  const done = key !== null && result?.id === id ? result : null;
  return {
    status: key === null ? ("idle" as const) : !done ? ("loading" as const) : done.code ? ("error" as const) : ("done" as const),
    data: done?.data,
    code: done?.code,
    retry: () => setAttempt((n) => n + 1),
  };
}
