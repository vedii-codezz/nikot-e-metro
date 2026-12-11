# PROGRESS (resume notes)

Branch `m7-finish`. Not merged to main. Rules: one commit per task, lint/typecheck/tests green, push after each commit, do not start M8.

## Production walking check (2026-12-12)
`x-walking: routed-enabled`. Nearest returned `routed` for all 3 Stations. Timing: cached point 0.9 s; fresh point 4.5–5.3 s (3 router calls one second apart, FOSSGIS policy). SPEC acceptance says Nearest < 2 s on 4G, so a fresh routed Nearest misses it.

## Done
- About page (`/about`, EN+BN, footer link) — tests, lint, typecheck green
- Favicon (icon.svg, icon.png 32 px, favicon.ico; served and linked, verified locally)
- Footer padding + fixed nav (measured: last footer link clear of the nav at scroll end, 360×640, EN/BN)

## Next
4. Stations ordered along each Line

## Open questions
- Fresh routed Nearest takes ~4.5 s (see above). Options: route only the nearest 1 Station and estimate the rest (labelled), or show the estimated list first and upgrade to routed. Owner decision (scope).
- MRK terms review is still the owner's (docs/MRK-TERMS-NOTES.md). The About page uses the plain attribution and "independent project" wording only.
