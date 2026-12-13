# DESIGN: Nikot-e-Metro

Feature and entity names: [SPEC.md](SPEC.md). Mobile-first (360 px baseline), WCAG 2.2 AA.

## 1. Principles

- One primary action per screen; thumb-reachable bottom area for main buttons.
- Colour never carries meaning alone: every Line shows colour **+ name**; `estimated`/`routed` shows text label + icon.
- Bengali is first-class: layouts tested with BN strings (often longer/taller than EN).
- Motion is CSS transitions only, for state changes (sheet open, option switch), and only under `motion-safe:` (`prefers-reduced-motion`). No animation library.

## 2. Palette: "Monsoon Green"

Contrast ratios computed with the WCAG 2.x formula. Thresholds: text 4.5:1; large text, icons, UI boundaries and map graphics 3:1 (WCAG 1.4.3 / 1.4.11). Values are shown as "on `bg` / on `surface`".

### Light mode

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `bg` | `#F3F5F1` | Page background | – |
| `surface` | `#FFFFFF` | Cards, sheets, inputs | – |
| `border` | `#D9DFD9` | Decorative dividers and card edges only | 1.2 / 1.4 (decorative, exempt) |
| `text` | `#162019` | Body text | 15.3 / 16.7 |
| `muted` | `#5B6B62` | Secondary text; **also input/control borders** | 5.1 / 5.6 |
| `primary` | `#2F5D50` | Buttons, links, active route, focus ring | 6.8 / 7.5; white text on it 7.5 |
| `primary-hover` | `#254A40` | Button/link hover, pressed | 9.0 / 9.9; white text on it 9.9 |
| `accent` | `#DD6C4E` ⚠ adjusted | Highlights, "you are here", icons, large elements only | 3.0 / 3.3; text on it: `text` (5.0) |
| `accent-text` | `#B5513A` | Accent colour for small text | 4.55 / 5.0 |
| `danger` | `#B91C1C` | Errors (unchanged) | 5.9 / 6.5 |
| `warn` | `#92400E` | `estimated` / `approximate` labels, fallback notice (unchanged) | 6.5 / 7.1 |
| `ok` | `#166534` | `routed` / `verified` labels (unchanged) | 6.5 / 7.1 |

### Dark mode (MVP, follows `prefers-color-scheme`)

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `dark-bg` | `#101714` | Page background | – |
| `dark-surface` | `#1C2621` | Cards, sheets, inputs | – |
| `dark-border` | `#2C3A33` | Decorative dividers and card edges only | 1.5 / 1.3 (decorative, exempt) |
| `dark-text` | `#E6ECE8` | Body text | 15.2 / 13.0 |
| `dark-muted` | `#A8B5AE` | Secondary text; also input/control borders | 8.6 / 7.3 |
| `dark-primary` | `#6FB3A0` | Links, button fill, active route, focus ring; **button text `#101714`** | 7.5 / 6.4; `#101714` on it 7.5 |
| `dark-accent` | `#F0957D` | Highlights, "you are here", icons; also passes as small text | 8.1 / 6.9 |
| `dark-danger` | `#F87171` | Errors (unchanged) | 6.6 / 5.6 |
| `dark-warn` | `#FBBF24` | `estimated` / `approximate` labels (unchanged) | 10.9 / 9.3 |
| `dark-ok` | `#4ADE80` | `routed` / `verified` labels (unchanged) | 10.4 / 8.9 |

### Palette check results (Monsoon Green)

| Finding | Ratio | Action |
|---|---|---|
| Light `accent` `#E07A5F` on `bg` | 2.7:1 (needs 3:1 for icons / large elements) | **Changed** to `#DD6C4E` (smallest darkening, same hue): 3.0 / 3.3 |
| White text on `accent` | 3.0–3.3:1 | Rule: text on accent fills uses `text` `#162019` (5.0:1) |
| White text on `dark-primary` | 2.4:1 | Rule: dark-mode button text is `#101714` (7.5:1) |
| `border` / `dark-border` | 1.2–1.5:1 | Kept: decorative only. Inputs and controls use `muted` / `dark-muted` borders (≥ 5:1) |
| `accent-text` on `bg` | 4.55:1 | Passes with a thin margin: don't place it on tinted fills darker than `bg` |
| All other text pairs | ≥ 5.1:1 | No change |

Implemented in `src/app/globals.css` as CSS variables + Tailwind theme (`bg-bg`, `text-text`, `bg-primary`, …). Derived tokens from the rules above:

| Token | Light | Dark | Source |
|---|---|---|---|
| `on-primary` | `#FFFFFF` | `#101714` | Button text rule |
| `on-accent` | `#162019` | `#101714` | Text on accent rule (dark: 8.1:1) |
| `accent-text` (dark) | – | `#F0957D` | Dark accent passes as small text |
| `primary-hover` (dark) | – | `#6FB3A0` | TODO: no dark hover colour defined yet; same as `dark-primary` |

### Kolkata Metro Line colours

Line names follow Metro Railway Kolkata (MRK) naming. **Hex values are our own** (chosen for contrast, close to the familiar line colours; not copied from MRK assets) and are what we seed into `lines.color_hex`. Line colours are unchanged by the Monsoon Green palette; re-check this table if any value changes. MRK attribution for names/codes in the app's About page. Operational status per Line: TODO (from verified data, not this doc).

| Line | Hex | Label text on chip | Text contrast | Stroke vs `bg` / `surface` / `dark-bg` / `dark-surface` |
|---|---|---|---|---|
| Blue Line (Line 1) | `#1D4ED8` | white | 6.7:1 | 6.1 / 6.7 / **2.7** / **2.3** |
| Green Line (Line 2) | `#15803D` | white | 5.0:1 | 4.6 / 5.0 / 3.6 / 3.1 |
| Purple Line (Line 3) | `#7E22CE` | white | 7.0:1 | 6.4 / 7.0 / **2.6** / **2.2** |
| Yellow Line (Line 4) | `#FACC15` | `text` `#162019` | 10.9:1 | **1.4** / **1.5** / 11.9 / 10.2 |
| Pink Line (Line 5) | `#BE185D` | white | 6.0:1 | 5.5 / 6.0 / 3.0 / **2.6** |
| Orange Line (Line 6) | `#C2410C` | white | 5.2:1 | 4.7 / 5.2 / 3.5 / 3.0 |

Casing rules (unchanged in principle, colours updated): light mode, Yellow gets a 1 px `text` `#162019` casing (15:1). Dark mode, Blue and Purple fail on both dark backgrounds and Pink fails on `dark-surface` (Green and Orange only just pass at 3.0–3.1:1 there), so every Line stroke in dark mode gets a 1 px `dark-text` `#E6ECE8` casing (≥ 13:1). Chips keep their text colours; the Yellow chip's text is now `#162019`.

Non-operational Lines/Stations on the Network Map: 50 % opacity + dashed stroke + "Planned" / "Under construction" text in legend.

## 3. Typography

| Role | Font | Notes |
|---|---|---|
| Latin | Noto Sans | Self-hosted via `next/font/google` (downloaded at build, no runtime request) |
| Bengali | Noto Sans Bengali | Decided. Same loading; pairs with Noto Sans; full conjunct (যুক্তাক্ষর) and broad glyph coverage |
| Numbers | Noto Sans, tabular figures | Distances, stop counts |

- Font stack: `"Noto Sans", "Noto Sans Bengali", system-ui, sans-serif`; set `lang="bn"` on BN content.
- Base 16 px, line-height 1.5 (BN 1.6 for matras/descenders). Scale: 14 / 16 / 18 / 22 / 28.
- Never truncate Station names mid-grapheme; wrap instead.
- Numerals: Western digits in EN; Bengali digits (০–৯) in BN via `Intl.NumberFormat('bn-IN')`.

## 4. Accessibility checklist

- Text ≥ 4.5:1, large text and UI/graphics ≥ 3:1.
- Touch targets ≥ 44×44 px.
- Full keyboard path; visible focus ring (`primary` / `dark-primary`, 2 px, offset 2 px; ≥ 6.4:1). Exception: the map's zoom buttons stay white in both schemes, so their ring sits inside the button (offset −2 px) in the light `primary` (owner, 2026-12-13).
- Map is never the only way: every map view has a list equivalent (Stations list, Journey steps).
- Geolocation denied → clear message + Landmark Search fallback, never a dead end.
- Live region (`aria-live="polite"`) announces search results count and Journey ready.
- Language Toggle is a real `<button>` with `aria-pressed`; its visible text "English / বাংলা" is its accessible name (WCAG 2.5.3 Label in Name; an `aria-label` that differs from the visible text failed Lighthouse).

## 5. Wireframes (360 px)

### Home / Search

```
┌──────────────────────────────┐
│ নিকটে মেট্রো    [EN | বাংলা] │  ← Language Toggle
│ A city, more connected.      │
├──────────────────────────────┤
│ ┌──────────────────────────┐ │
│ │ ◎ From: My location    ✕ │ │  ← Landmark Search
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ ⚑ To: Search place…      │ │
│ └──────────────────────────┘ │
│   ⇅ swap                     │
│                              │
│ Suggestions (while typing):  │
│  Ⓜ Station A    [Blue][Grn]  │
│  ⌂ Landmark B   college      │
│                              │
├──────────────────────────────┤
│ [ Find nearest station ]     │  ← Nearest Station Finder
│ [ Plan journey          ▶ ]  │  ← Journey Planner (primary)
├──────────────────────────────┤
│  Home   Nearest   Map        │  ← bottom nav
└──────────────────────────────┘
```

### Nearest Stations

```
┌──────────────────────────────┐
│ ← Nearest stations   [EN|বা] │
├──────────────────────────────┤
│ ┌─────── mini map ─────────┐ │
│ │   ◎ you    Ⓜ1   Ⓜ2       │ │
│ │            Ⓜ3            │ │
│ └──────────────────────────┘ │
│ 1 Station A   [Blue Line]    │
│   190 m · 3 min walk         │
│   ✓ routed                   │
│   [ Directions ] [ Details ]  │
│ ──────────────────────────── │
│ 2 Station B   [Green][Purple]│
│   420 m · 6 min walk         │
│   ≈ estimated (straight line)│
│ ──────────────────────────── │
│ 3 Station C   [Orange Line]  │
│   …                          │
├──────────────────────────────┤
│  Home   Nearest   Map        │
└──────────────────────────────┘
```

### Journey Result

```
┌──────────────────────────────┐
│ ← Journey            [EN|বা] │
│ My location → Landmark B     │
├──────────────────────────────┤
│ ~12 min ride · 6 stops ·     │
│ 1 change · 520 m 🚶           │
│ ≈ ride time approximate      │  ← rideTimeQuality (warn)
│ ⚠ Walking distances estimated│  ← fallback notice (warn)
├──────────────────────────────┤
│ 🚶 Walk 210 m to Station A    │
│    ≈ estimated               │
│ ┃ [Blue Line] towards Z      │
│ ┃ Station A → Station C      │
│ ┃ 4 stops · ~8 min (expand ▾)│
│ ⇄ Change at Station C        │
│    to [Green Line]           │
│ ┃ [Green Line] towards Q     │
│ ┃ Station C → Station E      │
│ ┃ 2 stops                    │
│ 🚶 Walk 310 m to Landmark B   │
│    ≈ estimated               │
├──────────────────────────────┤
│ [ Show on map ]              │
│ [ ▶ Preview in 3D ] (M10)    │
│ Other options (M8): fewer    │
│ changes · less walking       │
└──────────────────────────────┘
```

### Network Map

```
┌──────────────────────────────┐
│ ← Network map        [EN|বা] │
├──────────────────────────────┤
│                              │
│   ━━━Ⓜ━━━Ⓜ━━━━Ⓜ  (Blue)     │
│          ┃                   │
│   ━━Ⓜ━━━━⊕━━━Ⓜ━━ (Green)    │  ⊕ = Interchange
│          ┃                   │
│   ┄┄Ⓜ┄┄┄┄Ⓜ┄┄  (planned,     │
│               dashed, faded) │
│                     [◎] [+]  │
│                         [−]  │
├──────────────────────────────┤
│ Legend ▴  ☐ Show planned     │  ← bottom sheet
│ ■ Blue Line  ■ Green Line …  │
│ [ List view ]                │  ← accessible alternative
├──────────────────────────────┤
│  Home   Nearest   Map        │
└──────────────────────────────┘
```

Tap a Station → bottom sheet with Station Details (Lines, Interchanges, nearby Landmarks, "Plan from here" / "Plan to here").

### 3D Metro View (later, M10)

```
┌──────────────────────────────┐
│ ← Network map  [2D|3D] [EN|বা]│  ← ViewToggle (aria-pressed)
├──────────────────────────────┤
│     ▟▙   ▟█▙        ▟▙       │  ← fill-extrusion buildings
│  ━━━━[▣]━━━━━━[◈]━━━━━       │  [▣] Station Model
│        (Blue)    ┃           │  [◈] Interchange Model
│     ▟▙           ┃ (Green)   │
│        ▟█▙      [▣]          │
│                    [◎] [+]   │
│  pitch 50° (45–60°)    [−]   │
├──────────────────────────────┤
│ Tap a line to highlight it · │
│ tap a station for details    │
│ [ Station list ]             │  ← keyboard / screen-reader path
├──────────────────────────────┤
│  Home   Nearest   Map        │
└──────────────────────────────┘
```

Journey Preview (from Journey Result → "▶ Preview in 3D"):

```
┌──────────────────────────────┐
│ ← Journey preview    [2D|3D] │
│ ┌──────────────────────────┐ │
│ │ Journey preview – not live│ │  ← always visible banner
│ └──────────────────────────┘ │
│      🚶→[▣]━━🚆━━━[◈]         │  🚆 Preview Train (Line colour)
│                  ┃           │
│                  ┃           │
│                 [▣]→🚶        │
├──────────────────────────────┤
│ Now: Blue Line, Station A →  │  ← step text, aria-live
│      Station C               │
│ [⏮] [▶ Play] [⏸]             │
│ ●━━━━━━━○──────────────── ◆  │  ← scrub (slider role, ◆ = change)
│ Walk · Blue Line · ⇄ · Green │
└──────────────────────────────┘
```

### Station Card

```
┌──────────────────────────────┐
│ ━━ (drag handle)          ✕  │  ← bottom sheet, focus trapped
│ Station A                    │
│ স্টেশন এ                       │
│ [Blue Line] [Green Line]     │
│ ⇄ Interchange: Blue ⇄ Green  │
│   (walk distance if known)   │
│ Entrances                    │
│  • Gate 1 – Road X  (if any) │  ← StationEntrances, may be empty
│ Nearby                       │
│  • Landmark B   350 m ≈      │
│ [ Plan from here ]           │
│ [ Plan to here   ]  (primary)│
│ Full details →               │  ← Station Details page
└──────────────────────────────┘
```

Same card in 2D and 3D. Empty sections are hidden, not shown as "unknown".

### Avatar Builder (later, M11)

```
┌──────────────────────────────┐
│ ← Your avatar        [EN|বা] │
│ Optional · stays on device   │
├──────────────────────────────┤
│        ┌────────────┐        │
│        │   (3D      │        │  ← preview, aria-hidden
│        │  preview)  │        │
│        └────────────┘        │
│   [⟲ Rotate]  [Rotate ⟳]     │  ← buttons, not drag-only
│ "Avatar: narrow build, tone 3, │  ← alt text, aria-live
│  short black hair, teal      │
│  outfit, umbrella"           │
├──────────────────────────────┤
│ Body     ( ) ( ) (•) ( )     │  ← each row = radiogroup,
│ Skin     ● ● ● ● ● ●         │    arrow keys move,
│ Hair     [style ▾] [colour ▾]│    visible labels
│ Outfit   ● ● ● ● ● ●         │
│ Carry    (•)None ( )Bag      │
│          ( )Umbrella         │
├──────────────────────────────┤
│ [ Save avatar ]   (primary)  │
│ [ Skip ]  [ Reset ]          │
│ Export code · Import code    │
│ ☐ Use simple pin on maps     │
└──────────────────────────────┘
```

- Entry points: Settings, and a one-time dismissible card after the first Journey Result. "Skip" never prompts again.
- Swatches: ≥ 44 px targets, selected state = ring + check icon (not colour alone), names in `aria-label` ("Tone 3").
- Import: text field + "Import"; invalid code → inline `danger` message, nothing changes.

#### Avatar presets

**Approved (owner, 2026-12-13).** Ids are what AvatarConfig and the Avatar Code store.

| Part | Id | EN | BN | Hex | On light map | On dark map |
|---|---|---|---|---|---|---|
| Body shape | `narrow` | Narrow | সরু | | | |
| Body shape | `medium` | Medium | মাঝারি | | | |
| Body shape | `broad` | Broad | চওড়া | | | |
| Body shape | `tall` | Tall | উঁচু | | | |
| Skin tone | `tone-1` | Tone 1 | রং ১ | `#F5D7C0` | | |
| Skin tone | `tone-2` | Tone 2 | রং ২ | `#E2B392` | | |
| Skin tone | `tone-3` | Tone 3 | রং ৩ | `#C68E6A` | | |
| Skin tone | `tone-4` | Tone 4 | রং ৪ | `#A16C4A` | | |
| Skin tone | `tone-5` | Tone 5 | রং ৫ | `#784A31` | | |
| Skin tone | `tone-6` | Tone 6 | রং ৬ | `#4F2F20` | | |
| Hair style | `short` | Short | ছোট | | | |
| Hair style | `shoulder` | Shoulder-length | কাঁধ পর্যন্ত | | | |
| Hair style | `long` | Long | লম্বা | | | |
| Hair style | `bun` | Bun | খোঁপা | | | |
| Hair colour | `black` | Black | কালো | `#1A1614` | | |
| Hair colour | `dark-brown` | Dark brown | গাঢ় বাদামি | `#3F2A1D` | | |
| Hair colour | `brown` | Brown | বাদামি | `#7A4E2D` | | |
| Hair colour | `grey` | Grey | ধূসর | `#A7A7A7` | | |
| Outfit colour | `teal` | Teal | সবুজ-নীল | `#019D9A` | 3.0:1 | 5.9:1 |
| Outfit colour | `blue` | Blue | নীল | `#7486DC` | 3.1:1 | 5.8:1 |
| Outfit colour | `red` | Red | লাল | `#A43B40` | 5.9:1 | 3.0:1 |
| Outfit colour | `orange` | Orange | কমলা | `#CE771F` | 3.0:1 | 5.9:1 |
| Outfit colour | `mustard` | Mustard | সর্ষে হলুদ | `#926920` | 4.5:1 | 4.0:1 |
| Outfit colour | `violet` | Violet | বেগুনি | `#8D39B2` | 5.7:1 | 3.1:1 |
| Outfit colour | `pink` | Pink | গোলাপি | `#F94293` | 3.1:1 | 5.8:1 |
| Outfit colour | `grey` | Grey | ধূসর | `#6C6C6C` | 4.8:1 | 3.7:1 |
| Accessory | `none` | None | কিছু নয় | | | |
| Accessory | `bag` | Bag | ব্যাগ | | | |
| Accessory | `umbrella` | Umbrella | ছাতা | | | |

- Default (nothing chosen yet): `medium`, `tone-3`, `short` `black` hair, `teal` outfit, `none`.
- Outfit contrast is against the map background colours: `liberty` `#f8f4f0`, `dark` `#0c0c0c` (ratios cut, not rounded up).
- Outfits differ in lightness as well as hue (owner), in three steps: red and violet dark (L* 40–41), mustard and grey mid (46–47), teal, blue, orange and pink light (58). Inside a step only hue separates them: passing 3:1 on both maps limits L* to about 40–59, which leaves room for about three steps. Under simulated deuteranopia, protanopia and tritanopia the closest pair of outfits is ΔE00 9 apart.

## 6. Map

- MapLibre GL JS; OSM-based vector style, attribution "© OpenStreetMap contributors" always visible.
- Tiles/style: OpenFreeMap (free, no key), URLs in `NEXT_PUBLIC_MAP_STYLE_LIGHT_URL` and `NEXT_PUBLIC_MAP_STYLE_DARK_URL`; swappable for MapTiler free tier. Styles: `liberty` (light), `dark` (dark mode).
- Attribution: OpenFreeMap + "© OpenStreetMap contributors" (ODbL).
- Line strokes 4 px (6 px at zoom ≥ 14); Station markers 10 px white fill, 2 px Line-colour ring; Interchange markers larger with `text` ring. Active route: `primary` / `dark-primary`.

### "You are here" marker styles

| Style | Look | Used when |
|---|---|---|
| Pin Fallback (MVP default) | 24 px circle `accent` (dark: `dark-accent`), 3 px white ring, accuracy circle 15 % opacity | No avatar, reduced motion, no/slow WebGL, user choice |
| Avatar Marker (M11) | ~40 px tall 3D avatar at zoom 16, scales with zoom (min 24 px), soft ground shadow, 2 px white halo for ≥ 3:1 against any tile | Avatar exists, WebGL OK |
| Avatar sprite (M11) | Same avatar pre-rendered, 8 headings, no animation | 3D < 30 fps for 2 s |

### Avatar Walker (M11)

- Walks the first/last Walking Leg on Journey Result; faces the current segment's heading.
- Playback is illustrative, not real time: duration scaled to distance, capped at ~6 s per leg; plays once, stops at the Station; replay button.
- Visible pause/play button (WCAG 2.2.2: movement > 5 s must be pausable); never auto-plays with `prefers-reduced-motion`.
- Animates on `routed` legs only. `estimated` legs: dashed straight line + `estimated` label, no walker (avatar stays as Avatar Marker at the start).
- Alt text on the map region, e.g. "Your avatar, walking 210 metres to Station A" (EN/BN).

### 3D Metro View styling (M10)

| Element | Style |
|---|---|
| Station Model | One generic low-poly model (structure variants later), neutral `surface` body with a band in each open served Line's colour; never a replica of the real building |
| Interchange Model | Taller, `text` (dark: `dark-text`) ring + one band per Line |
| Line highlight | Selected Line at full opacity and +2 px width; other Lines 30 % opacity |
| Entrance connectors | Thin (1.5 px) neutral dashed line from each StationEntrance to the platform point, dot at both ends; 3D view, zoom ≥ 15. Schematic, never a walking route (the screen says so) |
| Selected Station | White halo, camera flies to zoom 16 (instant with reduced motion) |
| Buildings | `fill-extrusion`, neutral grey ~60 % opacity (light and dark), so Lines stay readable; omitted if tiles lack heights |
| Walking in preview | Moving 2D pin on `routed` legs (Avatar Walker from M11); `estimated` legs dashed, no motion |
| Preview Train | Stylised 2–3 car train in the Line colour, 1 px white outline (3:1 against map), no headlights or real livery; at least 40 px long and drawn fatter when zoomed out; a 20 px dot in the Line colour on the 2D map |
| "Journey preview – not live" banner | `warn` text on `surface`, always visible during preview, also announced once by screen readers |
| Not-live cues | No clocks, ETAs, platform numbers or countdowns anywhere in the preview |

