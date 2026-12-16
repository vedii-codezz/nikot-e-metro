"use client";

// Avatar Builder (SPEC AV1–AV4, AV11). No three.js in this file: the preview loads on demand.
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { avatarAltText } from "@/lib/avatar/alt-text";
import { ACCESSORY_IDS, BODY_SHAPE_IDS, DEFAULT_CONFIG, HAIR_COLOUR_IDS, HAIR_STYLE_IDS, OUTFIT_COLOUR_IDS, SKIN_TONE_IDS, type AvatarConfig } from "@/lib/avatar/config";
import { discardCorruptAvatar, loadAvatar, saveAvatar, skipAvatar } from "@/lib/avatar/storage";
import { webglAvailable } from "@/lib/map/webgl";
import { useLanguage } from "../language-provider";
import { Announced } from "../ui-pieces";
import { HAIR_HEX, OUTFIT_HEX, SKIN_HEX } from "./avatar-colours";
import { PinFallback } from "./pin-fallback";

const AvatarPreview = dynamic(() => import("./avatar-preview").then((m) => m.AvatarPreview), { ssr: false, loading: () => <div className="h-64 w-64" /> });

const TURN = Math.PI / 4;
const button = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-primary px-4 text-primary hover:bg-bg";

/** Native radios, so arrow keys and names come from the browser. With `hex`, each option is a swatch named for screen readers. */
function Choices<T extends string>({ name, legend, ids, value, label, hex, onPick }: { name: string; legend: string; ids: readonly T[]; value: T; label: (id: T) => string; hex?: Record<T, string>; onPick: (id: T) => void }): ReactNode {
  return (
    <fieldset className="mt-3">
      <legend className="font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {ids.map((id) =>
          hex ? (
            <label key={id} className="relative inline-flex h-11 w-11 cursor-pointer" title={label(id)}>
              <input type="radio" name={name} checked={value === id} onChange={() => onPick(id)} aria-label={label(id)} className="peer absolute inset-0 cursor-pointer opacity-0" />
              <span aria-hidden="true" style={{ backgroundColor: hex[id] }} className="pointer-events-none h-11 w-11 rounded-full border border-muted peer-checked:ring-4 peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-primary" />
              {/* a tick as well as the ring: never colour alone */}
              {value === id && <span aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto flex h-5 w-5 items-center justify-center rounded-full bg-white text-sm font-bold text-black">✓</span>}
            </label>
          ) : (
            <label key={id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 has-checked:border-primary has-checked:font-bold">
              <input type="radio" name={name} checked={value === id} onChange={() => onPick(id)} className="h-5 w-5 accent-primary" />
              {label(id)}
            </label>
          ),
        )}
      </div>
    </fieldset>
  );
}

export function AvatarBuilder() {
  const { lang, t } = useLanguage();
  const a = t.avatar;
  const router = useRouter();
  const [saved] = useState(() => loadAvatar());
  const [config, setConfig] = useState<AvatarConfig>(saved.config ?? DEFAULT_CONFIG);
  const [result, setResult] = useState<"saved" | "saveFailed" | null>(null);
  const [angle, setAngle] = useState(0);
  const [preview, setPreview] = useState(webglAvailable); // once: every probe creates a WebGL context
  const noPreview = useCallback(() => setPreview(false), []);
  // The message below is from `saved`, so it stays on screen after the bad value is gone (Q46).
  useEffect(() => {
    if (saved.corrupt) discardCorruptAvatar();
  }, [saved]);
  const change = (next: Partial<AvatarConfig>) => {
    setConfig((c) => ({ ...c, ...next }));
    setResult(null);
  };

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-xl font-bold">{a.title}</h1>
      <p className="text-muted">{a.intro}</p>
      <Announced text={saved.corrupt ? a.corrupt : ""} className="mt-2 rounded-lg bg-surface p-3 text-warn" />

      <div className="mt-3 flex flex-col items-center rounded-lg bg-surface p-3">
        {preview ? (
          <>
            <AvatarPreview config={config} angle={angle} onFail={noPreview} />
            <div className="flex gap-2">
              <button type="button" onClick={() => setAngle((v) => v - TURN)} className={button}><span aria-hidden="true">⟲&nbsp;</span>{a.rotateLeft}</button>
              <button type="button" onClick={() => setAngle((v) => v + TURN)} className={button}>{a.rotateRight}<span aria-hidden="true">&nbsp;⟳</span></button>
            </div>
          </>
        ) : (
          <>
            <PinFallback />
            <p className="mt-2 text-center">{a.noPreview}</p>
          </>
        )}
        <p aria-live="polite" className="mt-2 text-center">{avatarAltText(config, lang)}</p>
      </div>

      <Choices name="body" legend={a.groups.bodyShape} ids={BODY_SHAPE_IDS} value={config.bodyShape} label={(id) => a.bodyShape[id]} onPick={(bodyShape) => change({ bodyShape })} />
      <Choices name="skin" legend={a.groups.skinTone} ids={SKIN_TONE_IDS} value={config.skinTone} label={(id) => a.skinTone[id]} hex={SKIN_HEX} onPick={(skinTone) => change({ skinTone })} />
      <Choices name="hair-style" legend={a.groups.hairStyle} ids={HAIR_STYLE_IDS} value={config.hair.style} label={(id) => a.hairStyle[id]} onPick={(style) => change({ hair: { ...config.hair, style } })} />
      <Choices name="hair-colour" legend={a.groups.hairColour} ids={HAIR_COLOUR_IDS} value={config.hair.colour} label={(id) => a.hairColour[id]} hex={HAIR_HEX} onPick={(colour) => change({ hair: { ...config.hair, colour } })} />
      <Choices name="outfit" legend={a.groups.outfitColour} ids={OUTFIT_COLOUR_IDS} value={config.outfitColour} label={(id) => a.outfitColour[id]} hex={OUTFIT_HEX} onPick={(outfitColour) => change({ outfitColour })} />
      <Choices name="carry" legend={a.groups.accessory} ids={ACCESSORY_IDS} value={config.accessory} label={(id) => a.accessory[id]} onPick={(accessory) => change({ accessory })} />

      <button type="button" onClick={() => setResult(saveAvatar(config) ? "saved" : "saveFailed")} className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-on-primary hover:bg-primary-hover">
        {a.save}
      </button>
      <Announced text={result ? a[result] : ""} className={`mt-2 ${result === "saveFailed" ? "text-danger" : "text-ok"}`} />
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => { skipAvatar(); router.push("/"); }} className={button}>{a.skip}</button>
        <button type="button" onClick={() => change({ ...DEFAULT_CONFIG, marker: config.marker })} className={button}>{a.reset}</button>
      </div>
    </div>
  );
}
