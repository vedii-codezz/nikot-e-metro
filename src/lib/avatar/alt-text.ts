// Alt text for the avatar (SPEC AV11). The words, and their order in each language, are in the dictionaries.
import { dictionaries, type Lang } from "../i18n";
import type { AvatarConfig } from "./config";

export function avatarAltText(config: AvatarConfig, lang: Lang): string {
  const t = dictionaries[lang].avatar;
  return t.alt({
    body: t.bodyShape[config.bodyShape],
    tone: t.skinTone[config.skinTone],
    hair: t.hair[config.hair.style](t.hairColour[config.hair.colour]),
    outfit: t.outfitColour[config.outfitColour],
    accessory: config.accessory === "none" ? null : t.accessory[config.accessory],
  });
}
