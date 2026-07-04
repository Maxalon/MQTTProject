# Demiplane character sheet scraper

Scrapes a public "anyone with a link" Demiplane Nexus character sheet
(a client-side-rendered SPA) with headless Chromium via Playwright, and dumps
the character data to disk.

Target sheet (Avatar Legends, character "Jian"):
`https://app.demiplane.com/nexus/avatarlegends/character-sheet/457466eb-4025-4fdc-a7b1-d1e0ca41baad`

## What it does

1. Loads the URL in scripted Chromium and waits for **network idle** and for the
   text **"Jian"** to appear in the DOM (generous 45–60s timeouts).
2. **Primary extraction** — logs every network response and writes each JSON
   response body to its own `api_*.json` file (GraphQL operation names are
   included in filenames when present). The full request log goes to
   `network_log_*.json` so the real API endpoints can be identified from traffic.
3. **Fallback extraction** — dumps the fully rendered DOM (`rendered_dom_*.html`),
   the visible sheet text (`rendered_text_*.txt`), and a full-page screenshot.
4. If the sheet never renders headless, retries once **headful** with a normal
   desktop user agent (wrap with `xvfb-run` on a display-less machine).
5. At the end it prints the paths of everything written and which JSON files
   actually contain the character payload (i.e. include the string "Jian").

All output lands in this directory (`demiplane_dump/`).

## Setup and run

```bash
# local, no global installs
npm init -y
npm install playwright
npx playwright install chromium   # skip if a compatible Chromium is already present

node demiplane_dump/scrape_demiplane.js
# or, if playwright is installed elsewhere:
NODE_PATH=/path/to/node_modules node demiplane_dump/scrape_demiplane.js
```

The script honors `HTTPS_PROXY` automatically if set.

## Status

Not yet run successfully from the Claude Code remote environment: the session's
egress network policy denies `app.demiplane.com` (the proxy answers 403 to
CONNECT), so the page could not be fetched there. Run the script locally, or
allow `*.demiplane.com` in the environment's network policy and re-run.
