// Avatar Code (SPEC AV5): `NEM1.` + base64url(JSON). Pasted text is untrusted: size first, then shape, then the schema.
import { AvatarConfig } from "./config";

export const MAX_CODE_LENGTH = 300; // the longest valid code is 224 characters

export type CodeError = "format" | "too-long" | "version" | "invalid";

export function encodeAvatarCode(config: AvatarConfig): string {
  // Only preset ids go in, all ASCII, so btoa is enough.
  return `NEM1.${btoa(JSON.stringify(config)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

export function decodeAvatarCode(text: string): { ok: true; config: AvatarConfig } | { ok: false; error: CodeError } {
  const fail = (error: CodeError) => ({ ok: false as const, error });
  const code = text.trim();
  if (code.length > MAX_CODE_LENGTH) return fail("too-long");
  const match = code.match(/^NEM(\d+)\.([A-Za-z0-9_-]+)$/);
  if (!match) return fail("format");
  if (match[1] !== "1") return fail("version");
  let value: unknown;
  try {
    value = JSON.parse(atob(match[2].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return fail("invalid");
  }
  const parsed = AvatarConfig.safeParse(value);
  if (parsed.success) return { ok: true, config: parsed.data };
  const v = (value as { v?: unknown } | null)?.v;
  return fail(typeof v === "number" && v !== 1 ? "version" : "invalid");
}
