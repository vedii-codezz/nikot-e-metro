import { readFileSync } from "node:fs";
import { Box3, Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { ACCESSORY_IDS, BODY_SHAPE_IDS, DEFAULT_CONFIG, HAIR_STYLE_IDS, type AvatarConfig } from "@/lib/avatar/config";
import { HAIR_HEX, OUTFIT_HEX, SKIN_HEX } from "./avatar-colours";
import { avatarMesh } from "./avatar-meshes";

const bounds = (g: BufferGeometry) => new Box3().setFromBufferAttribute(g.getAttribute("position") as never);
const size = (over: Partial<AvatarConfig>) => bounds(avatarMesh({ ...DEFAULT_CONFIG, ...over })).getSize(new Vector3());
const shape = (over: Partial<AvatarConfig>) => Array.from(avatarMesh({ ...DEFAULT_CONFIG, ...over }).getAttribute("position").array).join();

const every: AvatarConfig[] = BODY_SHAPE_IDS.flatMap((bodyShape) =>
  HAIR_STYLE_IDS.flatMap((style) => ACCESSORY_IDS.map((accessory) => ({ ...DEFAULT_CONFIG, bodyShape, accessory, hair: { style, colour: "black" as const } }))));

describe("avatarMesh", () => {
  it("stands on the ground, person-sized in metres and low-poly, whatever is chosen", () => {
    for (const config of every) {
      const g = avatarMesh(config);
      const box = bounds(g);
      expect(box.min.z).toBeCloseTo(0, 5);
      expect(box.max.z).toBeGreaterThan(1.6);
      expect(box.max.z).toBeLessThan(2.5);
      expect(g.index!.count / 3).toBeLessThan(1500);
      expect(g.getAttribute("color").count).toBe(g.getAttribute("position").count);
    }
  });

  it("looks different for every body shape, hair style and accessory", () => {
    expect(new Set(BODY_SHAPE_IDS.map((bodyShape) => shape({ bodyShape }))).size).toBe(4);
    expect(new Set(HAIR_STYLE_IDS.map((style) => shape({ hair: { style, colour: "black" } }))).size).toBe(4);
    expect(new Set(ACCESSORY_IDS.map((accessory) => shape({ accessory }))).size).toBe(3);
    expect(size({ bodyShape: "broad" }).x).toBeGreaterThan(size({ bodyShape: "narrow" }).x);
    expect(size({ bodyShape: "tall" }).z).toBeGreaterThan(size({ bodyShape: "medium" }).z);
  });

  it("uses exactly the preset colours in DESIGN §5", () => {
    const design = readFileSync("docs/DESIGN.md", "utf8");
    const rows = (part: string) => Object.fromEntries([...design.matchAll(new RegExp(`^\\| ${part} \\| \`([\\w-]+)\` \\|[^|]*\\|[^|]*\\| \`(#\\w{6})\``, "gm"))].map((m) => [m[1], m[2]]));
    expect(SKIN_HEX).toEqual(rows("Skin tone"));
    expect(HAIR_HEX).toEqual(rows("Hair colour"));
    expect(OUTFIT_HEX).toEqual(rows("Outfit colour"));
  });
});
