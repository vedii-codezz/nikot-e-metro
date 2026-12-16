"use client";

import dynamic from "next/dynamic";

// Browser only: the builder starts from what localStorage holds, which the server cannot know.
export const AvatarBuilderLazy = dynamic(() => import("./avatar-builder").then((m) => m.AvatarBuilder), { ssr: false });
