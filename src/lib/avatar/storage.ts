// The avatar lives only in this browser (SPEC AV4). Storage can be missing, blocked or full; none of that may break a page.
import { AvatarConfig } from "./config";

export const AVATAR_KEY = "nem.avatar.v1";
export const SKIPPED_KEY = "nem.avatar.skipped";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;

const browserStore = (): Store => {
  try {
    return globalThis.localStorage ?? null; // reading the property itself throws when site data is blocked
  } catch {
    return null;
  }
};

/** `corrupt` tells "saved but unreadable" (the user is told once) apart from "nothing saved". */
export function loadAvatar(store: Store = browserStore()): { config: AvatarConfig | null; corrupt: boolean } {
  let raw: string | null;
  try {
    raw = store?.getItem(AVATAR_KEY) ?? null;
  } catch {
    raw = null;
  }
  if (raw === null) return { config: null, corrupt: false };
  try {
    return { config: AvatarConfig.parse(JSON.parse(raw)), corrupt: false };
  } catch {
    return { config: null, corrupt: true };
  }
}

/** False when the browser would not keep it. */
export function saveAvatar(config: AvatarConfig, store: Store = browserStore()): boolean {
  try {
    store?.setItem(AVATAR_KEY, JSON.stringify(config));
    return store !== null;
  } catch {
    return false;
  }
}

/** Call once the user has been told (Q46). The skip flag stays. */
export function discardCorruptAvatar(store: Store = browserStore()): void {
  try {
    store?.removeItem(AVATAR_KEY);
  } catch {
    // it will then be reported again
  }
}

export function deleteAvatar(store: Store = browserStore()): void {
  for (const key of [AVATAR_KEY, SKIPPED_KEY])
    try {
      store?.removeItem(key);
    } catch {
      // nothing to delete from storage that refuses us
    }
}

export function skipAvatar(store: Store = browserStore()): void {
  try {
    store?.setItem(SKIPPED_KEY, "1");
  } catch {
    // the prompt may then show again
  }
}

export function isSkipped(store: Store = browserStore()): boolean {
  try {
    return store?.getItem(SKIPPED_KEY) === "1";
  } catch {
    return false;
  }
}
