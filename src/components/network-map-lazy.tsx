"use client";

import dynamic from "next/dynamic";
import { StateMessage } from "./ui-pieces";

/** The only way screens import the map: MapLibre (~800 KB) loads when a map is actually shown. */
export const NetworkMapLazy = dynamic(() => import("./network-map").then((m) => m.NetworkMap), {
  ssr: false,
  loading: () => <StateMessage kind="loading" text="…" />,
});
