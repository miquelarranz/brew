# 0003: Visual direction

Status: **Accepted.** The owner chose Warm Editorial on 2026-12-16.

## Context

Brew needs a visual direction before design tokens are built. Four directions were drafted from research on specialty roasters and coffee tools. The owner chose "Warm Editorial". The mockups (home, brew-log form at 390 px, public bag page) are in the artifact "Brew: visual direction ideas", board C (https://claude.ai/artifact/3ynrjCrB5YPTgs72k8Aor3).

## Decision

Warm Editorial: cafe-menu warmth, with cream, espresso brown, terracotta and a soft serif. Light only, mobile-first (as in books-repository `0007-design-tokens-light-only.md`).

### Colours

| Name | Hex | Use |
|---|---|---|
| Cream | #FAF1E3 | page background |
| Milk | #FFFAF1 | cards, inputs |
| Espresso | #3A2417 | text, grind block background |
| Roast | #6B5445 | secondary text |
| Terracotta | #A8431F | accent text, primary button |
| Crema | #F3D3B6 | "next time" note background |
| Line | #E4D2BB | borders, dividers |

### Type (Google Fonts)

- Fraunces (600): headings, bag names, the grind figure, the "next time" text.
- Nunito Sans (400, 600, 700): body, labels, numbers.

### Guidelines

- The grind setting is the key figure. It sits on an Espresso block with Cream text, in large Fraunces, with the grinder name beside it.
- The "next time" note sits on a Crema block, in Fraunces at about 20 px, with a small label. It appears on the home recipe card, in the brew-log form and on the public bag page.
- Recipe figures (dose, water, temperature, time) are shown as a row of four label-and-value pairs.
- Tasting notes are pills: Cream fill, thin Line border, fully rounded.
- Cards: Milk fill, 1 px Line border, 16 px radius. No shadows.
- The primary button is Terracotta with Milk text, at least 48 px tall. Selected chips are Espresso with Cream text.
- Touch targets are at least 44 px.
- All text pairs meet 4.5:1. Checked ratios: Espresso on Cream 12.98, Roast on Cream 6.3, Terracotta on Cream 5.38, Milk on Terracotta 5.79, Cream on Espresso 12.98, Espresso on Crema 10.25.
- No dark mode for now.

## Consequences

The design tokens ticket can start and takes its values from this record.
