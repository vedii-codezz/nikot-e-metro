"use client";

import { useEffect, useRef } from "react";
import type { AvatarConfig } from "@/lib/avatar/config";
import { createAvatarScene } from "./avatar-scene";

export function AvatarPreview({ config, angle, onFail }: { config: AvatarConfig; angle: number; onFail: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof createAvatarScene> | null>(null);
  useEffect(() => {
    try {
      scene.current = createAvatarScene(host.current!);
    } catch {
      onFail();
    }
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, [onFail]);
  useEffect(() => scene.current?.draw(config, angle), [config, angle]);
  // the light map colour in both schemes, or dark hair and trousers vanish into the dark card
  return <div ref={host} className="h-64 w-64 rounded-lg bg-[#f8f4f0]" />;
}
