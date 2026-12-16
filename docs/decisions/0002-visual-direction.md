# 0002: Visual direction

Status: **Accepted.** The owner chose Direction C, Warm Editorial, on 2026-12-16.

## Context

Brew needs a visual direction before design tokens are built. Design is light-only first and mobile-first (as in books-repository `0007-design-tokens-light-only.md`).

Four directions were drafted from research on specialty roasters and coffee tools (type, palette, photography versus illustration, bag-label conventions, tasting-note typography). Each shows named colours with hex values, two Google Fonts, and mockups of the home screen (current bag and recipe card), the brew-log form at 390 px, and the public bag page. The grind setting and the "next time" note are prominent in every mockup. All text colours meet 4.5:1 contrast.

Artifact: "Brew: visual direction ideas" (https://claude.ai/artifact/3ynrjCrB5YPTgs72k8Aor3, private to the owner).

## Options

| | Direction | Fonts | Key colours |
|---|---|---|---|
| A | Kraft & Ink: bag-label graphics, rust stamp | Archivo, IBM Plex Mono | Kraft #EFE4D0, Ink #1C1915, Rust #9C3A12, Tape #F2CF73 |
| B | Quiet Roastery: Nordic calm, sage green | Instrument Serif, Inter | Oat #F7F6F1, Spruce ink #1E2421, Sage #35553F |
| C | Warm Editorial: cafe-menu warmth | Fraunces, Nunito Sans | Cream #FAF1E3, Espresso #3A2417, Terracotta #A8431F |
| D | Colour Block: flat colour, playful | Bricolage Grotesque, DM Mono | Custard #FFF6E5, Plum #2B1840, Tangerine #F28C38, Pink #FFC4DA |

The owner may choose one direction or a mix.

## Decision

Direction C, Warm Editorial, with no changes to its palette or fonts.

- Fonts (Google Fonts): Fraunces for headings, names and the grind figure; Nunito Sans for body, labels and numbers.
- Colours: Cream #FAF1E3 (background), Milk #FFFAF1 (cards), Espresso #3A2417 (text), Roast #6B5445 (secondary text), Terracotta #A8431F (accent text and primary button), Crema #F3D3B6 (next-time note), Line #E4D2BB (borders).
- The grind setting sits on an Espresso block with Cream text. The "next time" note sits on Crema.
- Light only, mobile-first. All text pairs are at least 4.5:1.

The other three directions are not adopted.

## Consequences

The design tokens ticket can now start. It takes its values from Direction C in the artifact.
