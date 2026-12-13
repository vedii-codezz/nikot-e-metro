"use client";

// Journey Preview (SPEC TD7–TD11). Illustrative only: it shows no time of any kind and never plays by itself.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { callApi, errorMessageKey } from "@/lib/api-client";
import type { NetworkFC, Overlay } from "@/lib/map/network-data";
import { buildTimeline, sampleTimeline, type PreviewLeg, type PreviewPoint } from "@/lib/three-d/timeline";
import { useApiRequest } from "@/lib/use-api-request";
import { useLanguage } from "../language-provider";
import { NetworkMapLazy } from "../network-map-lazy";
import { StateMessage } from "../ui-pieces";
import { useViewMode } from "../use-view-mode";
import { ViewToggle } from "../view-toggle";

export type PreviewStep = PreviewLeg & { step?: string; colorHex?: string };
const SLIDER = 1000;
const REDRAW = 200; // React re-renders at most this many times per playback; the map moves every frame

export function JourneyPreview({ legs, overlay }: { legs: PreviewStep[]; overlay: Overlay }) {
  const { t } = useLanguage();
  const mode = useViewMode(true); // "Preview in 3D" asks for 3D, but the fallbacks still apply
  const api = useApiRequest<NetworkFC>("network-preview", () => callApi("/api/network"));
  const timeline = useMemo(() => buildTimeline(legs), [legs]);
  const pointAt = useCallback(
    (at: number): PreviewPoint | null => {
      const s = sampleTimeline(timeline, at);
      // The timeline holds no `estimated` walk, so nothing ever moves along one.
      return s ? { kind: s.kind, position: s.position, bearingDeg: s.bearingDeg, colorHex: legs[s.legIndex].colorHex } : null;
    },
    [legs, timeline],
  );
  const start = useMemo(() => pointAt(0), [pointAt]);

  // A changed Journey (a routed walk replaced its estimate) starts over, paused.
  const [state, setState] = useState({ timeline, t: 0, playing: false });
  const { t: shownT, playing } = state.timeline === timeline ? state : { t: 0, playing: false };
  const playhead = useRef(0);
  const sink = useRef<((p: PreviewPoint | null) => void) | null>(null);

  const moveTo = useCallback(
    (at: number, play: boolean) => {
      playhead.current = at;
      sink.current?.(pointAt(at));
      setState({ timeline, t: at, playing: play });
    },
    [pointAt, timeline],
  );

  useEffect(() => {
    playhead.current = 0;
    sink.current?.(pointAt(0));
  }, [pointAt]);

  useEffect(() => {
    if (!playing) return;
    let last: number | null = null;
    let id = 0;
    const frame = (now: number) => {
      if (last !== null) playhead.current = Math.min(1, playhead.current + (now - last) / (timeline.durationS * 1000));
      last = now;
      const at = playhead.current;
      sink.current?.(pointAt(at));
      const rounded = at >= 1 ? 1 : Math.floor(at * REDRAW) / REDRAW;
      setState((s) => (s.timeline === timeline && s.t === rounded && at < 1 ? s : { timeline, t: rounded, playing: at < 1 }));
      if (at < 1) id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [playing, pointAt, timeline]);

  // Filled after mounting: a live region that appears with its text already in it is often not read.
  const announce = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (announce.current) announce.current.textContent = t.preview.notLive;
  }, [t]);

  const movable = timeline.segments.length > 0;
  const now = sampleTimeline(timeline, shownT);
  const step = (now && legs[now.legIndex].step) || "";
  const button = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-primary px-4 text-primary hover:bg-bg disabled:opacity-50";

  return (
    <section aria-label={t.preview.title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{t.preview.title}</h2>
        {mode.webgl && <ViewToggle threeD={mode.threeD} choose={mode.choose} />}
      </div>
      <p data-testid="not-live" className="mt-2 rounded-lg bg-surface p-3 font-medium text-warn">{t.preview.notLive}</p>
      <p ref={announce} role="status" className="sr-only" />
      <div className="mt-2 h-72">
        {api.status === "done" && (
          <NetworkMapLazy
            data={api.data!}
            showPlanned={false}
            overlay={overlay}
            threeD={mode.threeD}
            autoCamera={mode.autoCamera}
            onSlow={mode.onSlow}
            on3dError={mode.onFail}
            previewRef={sink}
            initialPreview={start}
            className="h-full"
          />
        )}
        {api.status === "loading" && <StateMessage kind="loading" text={t.states.loading} />}
        {api.status === "error" && <StateMessage kind="error" text={t.errors[errorMessageKey(api.code!)]} action={{ label: t.states.retry, onClick: api.retry }} />}
      </div>
      {mode.notice && <p className="mt-2 text-sm text-warn">{t.map[mode.notice]}</p>}
      {!movable && <p className="mt-2 text-sm text-muted">{t.preview.nothing}</p>}
      <p data-testid="step" aria-live="polite" className="mt-2 min-h-6">{step}</p>
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={!movable} onClick={() => moveTo(0, false)} className={button}>{t.preview.restart}</button>
        <button type="button" disabled={!movable} onClick={() => moveTo(playing ? playhead.current : playhead.current >= 1 ? 0 : playhead.current, !playing)} className={button}>
          {playing ? t.preview.pause : t.preview.play}
        </button>
      </div>
      <input
        type="range"
        min={0}
        max={SLIDER}
        value={Math.round(shownT * SLIDER)}
        disabled={!movable}
        aria-label={t.preview.position}
        aria-valuetext={step}
        onChange={(e) => moveTo(Number(e.target.value) / SLIDER, false)}
        className="mt-2 min-h-11 w-full accent-primary"
      />
      {/* ◆ marks each Interchange on the slider; the Journey's step list says it in words. */}
      <div aria-hidden="true" className="relative h-4 text-xs text-muted">
        {timeline.interchanges.map((x) => (
          <span key={x.legIndex} className="absolute -translate-x-1/2" style={{ left: `${x.t * 100}%` }}>◆</span>
        ))}
      </div>
    </section>
  );
}
