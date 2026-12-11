"use client";

import { useEffect, useRef, useState } from "react";
import { postJson } from "./api-client";
import type { Upgrade, WalkTarget } from "./walk-upgrade";

type State = { id: string | null; done: Record<string, Upgrade>; fellBack: boolean; last: string | null };
const EMPTY: State = { id: null, done: {}, fellBack: false, last: null };

/** After the estimates are on screen, ask the server for routed walks one leg at a time (it keeps FOSSGIS at 1 request per second).
 *  `id` names what the targets belong to; a new id starts over and old results are never shown for it. null waits. */
export function useWalkUpgrades(id: string | null, targets: WalkTarget[]) {
  const [state, setState] = useState<State>(EMPTY);
  const latest = useRef(targets);
  useEffect(() => {
    latest.current = targets;
  });

  useEffect(() => {
    if (id === null) return;
    let live = true;
    (async () => {
      for (const t of latest.current) {
        let r: { leg: Upgrade; fellBack: boolean };
        try {
          r = await postJson("/api/walk", { from: t.from, to: t.to });
        } catch {
          return; // estimates stay; no retry storm against the router
        }
        if (!live || !r?.leg) return; // a malformed answer is treated like an error: keep the estimates
        setState((prev) => {
          const same = prev.id === id;
          const base = same ? prev : { ...EMPTY, id };
          // Only a routed leg replaces what is on screen; an estimate from the server is what the screen already shows.
          return { ...base, fellBack: base.fellBack || r.fellBack, ...(r.leg.mode === "routed" ? { done: { ...base.done, [t.key]: r.leg }, last: t.key } : {}) };
        });
        if (r.leg.mode === "estimated" && !r.fellBack) return; // routing is off on this deployment: the rest would answer the same
      }
    })();
    return () => {
      live = false;
    };
  }, [id]);

  return state.id === id ? state : EMPTY;
}
