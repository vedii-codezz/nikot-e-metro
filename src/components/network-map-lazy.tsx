"use client";

import dynamic from "next/dynamic";

/** The only way screens import the map: MapLibre (~800 KB) loads when a map is actually shown. */
export const NetworkMapLazy = dynamic(() => import("./network-map").then((m) => m.NetworkMap), {
  ssr: false,
  loading: () => <div aria-hidden="true" className="h-full" />, // the caller sizes the box, so nothing jumps
});
