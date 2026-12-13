// The avatar is preset ids only (DATA_MODEL §6), so an imported code cannot carry arbitrary values. Colours live with the meshes.
import { z } from "zod";

export const BODY_SHAPE_IDS = ["narrow", "medium", "broad", "tall"] as const;
export const SKIN_TONE_IDS = ["tone-1", "tone-2", "tone-3", "tone-4", "tone-5", "tone-6"] as const;
export const HAIR_STYLE_IDS = ["short", "shoulder", "long", "bun"] as const;
export const HAIR_COLOUR_IDS = ["black", "dark-brown", "brown", "grey"] as const;
export const OUTFIT_COLOUR_IDS = ["teal", "blue", "red", "orange", "mustard", "violet", "pink", "grey"] as const;
export const ACCESSORY_IDS = ["none", "bag", "umbrella"] as const;

export const AvatarConfig = z.strictObject({
  v: z.literal(1),
  bodyShape: z.enum(BODY_SHAPE_IDS),
  skinTone: z.enum(SKIN_TONE_IDS),
  hair: z.strictObject({ style: z.enum(HAIR_STYLE_IDS), colour: z.enum(HAIR_COLOUR_IDS) }),
  outfitColour: z.enum(OUTFIT_COLOUR_IDS),
  accessory: z.enum(ACCESSORY_IDS),
  marker: z.enum(["avatar", "pin"]).default("avatar"), // "Use simple pin"
});
export type AvatarConfig = z.infer<typeof AvatarConfig>;

export const DEFAULT_CONFIG: AvatarConfig = { v: 1, bodyShape: "medium", skinTone: "tone-3", hair: { style: "short", colour: "black" }, outfitColour: "teal", accessory: "none", marker: "avatar" };
