// Readable chip text and casing for any Line colour (DESIGN §2). Line colours come from the DB, so compute rather than hard-code per Line.
const DARK_TEXT = "#162019";
const LIGHT_PAGE_BG = "#f3f5f1";

const channels = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** White on dark colours, dark text on light ones (the Yellow Line), whichever reads better. */
export const chipTextColor = (hex: string): string => (contrast("#ffffff", hex) >= contrast(DARK_TEXT, hex) ? "#ffffff" : DARK_TEXT);

/** Light mode: a stroke below 3:1 on the page (Yellow) gets a 1 px dark casing. Dark mode casing is CSS and applies to every Line. */
export const needsLightCasing = (hex: string): boolean => contrast(hex, LIGHT_PAGE_BG) < 3;
