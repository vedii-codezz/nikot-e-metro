// Error responses for every Route Handler (docs/API.md "Error shape"). `code` is the stable key the UI maps to EN/BN
// text later; `message` is developer English and is not translated here.
import { ZodError } from "zod";
import { OUT_OF_SERVICE_AREA } from "../validation";

const STATUS = { INVALID_INPUT: 400, OUT_OF_SERVICE_AREA: 422, NOT_FOUND: 404, NO_ROUTE: 404, RATE_LIMITED: 429, INTERNAL: 500 } as const;
export type ErrorCode = keyof typeof STATUS;

export class ApiError extends Error {
  constructor(readonly code: ErrorCode, message: string, readonly details: Record<string, unknown> = {}) {
    super(message);
  }
}

export const apiError = (code: ErrorCode, message: string, details: Record<string, unknown> = {}) =>
  Response.json({ error: { code, message, details } }, { status: STATUS[code] });

function fromZod(error: ZodError): Response {
  const issues = error.issues.map((i) => ({ path: i.path.join("."), code: i.code }));
  const outside = error.issues.some((i) => (i as { params?: { code?: string } }).params?.code === OUT_OF_SERVICE_AREA);
  const first = error.issues[0];
  const message = `${first.path.join(".") || "input"}: ${first.message}`;
  // Out of area wins only when nothing else is wrong with the input.
  return outside && error.issues.every((i) => (i as { params?: { code?: string } }).params?.code === OUT_OF_SERVICE_AREA)
    ? apiError("OUT_OF_SERVICE_AREA", message, { issues })
    : apiError("INVALID_INPUT", message, { issues });
}

/** Runs a handler body; maps validation, ApiError and unexpected failures to the error shape. */
export async function withErrors(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    // Next.js signals "this route is dynamic" or a redirect by throwing; swallowing it would break the framework.
    const digest = (e as { digest?: unknown } | null)?.digest;
    if (typeof digest === "string" && (digest.startsWith("NEXT_") || digest === "DYNAMIC_SERVER_USAGE")) throw e;
    if (e instanceof ApiError) return apiError(e.code, e.message, e.details);
    if (e instanceof ZodError) return fromZod(e);
    // Log the error type only: messages from the DB or fetch can contain request values, and user location is never logged (AGENTS rule 6).
    console.error("unexpected error", e instanceof Error ? e.name : typeof e);
    return apiError("INTERNAL", "Unexpected error");
  }
}
