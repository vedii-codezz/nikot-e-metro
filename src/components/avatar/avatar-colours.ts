// Apart from the meshes: the swatches need these without loading three.js.
import type { AvatarConfig } from "@/lib/avatar/config";

// DESIGN §5
export const SKIN_HEX: Record<AvatarConfig["skinTone"], string> = { "tone-1": "#F5D7C0", "tone-2": "#E2B392", "tone-3": "#C68E6A", "tone-4": "#A16C4A", "tone-5": "#784A31", "tone-6": "#4F2F20" };
export const HAIR_HEX: Record<AvatarConfig["hair"]["colour"], string> = { black: "#1A1614", "dark-brown": "#3F2A1D", brown: "#7A4E2D", grey: "#A7A7A7" };
export const OUTFIT_HEX: Record<AvatarConfig["outfitColour"], string> = { teal: "#019D9A", blue: "#7486DC", red: "#A43B40", orange: "#CE771F", mustard: "#926920", violet: "#8D39B2", pink: "#F94293", grey: "#6C6C6C" };
