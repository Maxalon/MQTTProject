# Jian — character dossier

A self-contained, styled dossier for the Avatar Legends character **Jian (坚,
steadfast/solid)** — playbook *The Hammer*, an earthbender from Ba Sing Se —
plus the structured data it was built from.

## Files

| File | What it is |
| --- | --- |
| **`index.html`** | The dossier. **Open it in any browser** (double-click, or `file://` it) — everything (CSS, the house-seal canvas, fonts via system stack) is inlined, so it works offline with no build step and no network. |
| `character.json` | The structured character data extracted from the public sheet — identity, playbook, moves, techniques, backgrounds, the four history answers, and the full backstory. This is the "result." |
| `build.js` | Regenerates `index.html` from `character.json` + `styles.css`. |
| `styles.css` | The dossier's styling (Earth Kingdom stone / jade / antique-gold, light + dark themes). |

## Rebuild

```bash
node build.js        # reads character.json + styles.css, writes index.html
```

No dependencies — plain Node, no network.

## Where the data came from

The character data was pulled browser-free from the public Nexus sheet using
[`../extract_sheet_html.js`](../extract_sheet_html.js): the page server-renders
the full character payload into its HTML (React Server Component flight stream),
so a single HTTP GET returns everything here.

Source sheet: <https://app.demiplane.com/nexus/avatarlegends/character-sheet/457466eb-4025-4fdc-a7b1-d1e0ca41baad>

## What's complete vs. not

Everything the sheet **stores as data** is captured and shown: identity, look,
demeanor, playbook + feature, moves, techniques (with mastery), backgrounds,
training, all four history answers, and the complete backstory.

The **live computed values** — the four stat ratings (Creativity / Focus /
Harmony / Passion), the Balance position, marked Conditions, and Fatigue — are
calculated by Demiplane's engine and are *not* stored as plain values in the
payload, so they are shown structurally rather than with numbers. The one
recorded exception, the **Passion boost (+1)**, is included. No values were
invented.
