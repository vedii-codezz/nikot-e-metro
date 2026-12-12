// Client side of the API error contract (docs/API.md): the UI maps stable codes to EN/BN text; the API never translates.
export const ERROR_CODES = ["INVALID_INPUT", "OUT_OF_SERVICE_AREA", "NOT_FOUND", "NO_ROUTE", "INTERNAL", "NETWORK"] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export class ApiFailure extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** Signal but no data: a request can hang for minutes, so give up and say there is no connection. */
export const CLIENT_TIMEOUT_MS = 8000;

export async function callApi<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS), ...init });
  } catch {
    throw new ApiFailure("NETWORK");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
    throw new ApiFailure(body?.error?.code ?? "INTERNAL");
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiFailure("NETWORK"); // the body stalled or was cut off
  }
}

export const postJson = <T>(url: string, body: unknown) =>
  callApi<T>(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const errorMessageKey = (code: string): ErrorCode => ((ERROR_CODES as readonly string[]).includes(code) ? (code as ErrorCode) : "INTERNAL");
