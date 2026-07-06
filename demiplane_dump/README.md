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

## Browser-free extractor (recommended, and what actually worked here)

The Nexus sheet is a **Next.js** app that *server-renders* the full character
payload into the initial HTML — inside the React Server Component "flight"
stream (`self.__next_f.push([...])`). So the entire character **definition** can
be pulled with a single HTTP GET, no headless browser required:

```bash
# honors HTTPS_PROXY on Node >= 22.21 when NODE_USE_ENV_PROXY=1
NODE_USE_ENV_PROXY=1 node demiplane_dump/extract_sheet_html.js
# or parse a saved page:  node demiplane_dump/extract_sheet_html.js --html saved.html
```

It writes:

- `character_<slug>.json` — the structured character payload (playbook, moves,
  techniques, backgrounds, training, history-question answers, backstory, …).
- `rendered_text_<slug>.txt` — the readable prose.
- `flight_raw_<slug>.txt` — the full decoded flight stream (for debugging).

The **live computed values** (balance, fatigue, current conditions, stat totals)
are streamed separately from `https://character.demiplane.com/stream-engines`.
That endpoint accepts an unauthenticated `POST` for a public sheet; feed it
`nexusSlug`, `sourceNexuses` (from `enginePlan.versionMap`), and
`engineIdsBySource` (from `enginePlan.requiredEngineIdsBySource`) — all present
in `character_<slug>.json` — and it returns the engine computation graph as
NDJSON.

## Setup and run (the Playwright scraper)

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

- **Character data: successfully extracted** from the Claude Code remote
  environment via the browser-free extractor above (`app.demiplane.com` is now
  reachable through the egress proxy — `curl`/Node get HTTP 200/307).
- **The Playwright (Chromium) path does not work through this environment's
  egress proxy.** The proxy re-terminates TLS, and Chromium's connection to
  `app.demiplane.com` is reset (`net::ERR_CONNECTION_RESET`) even though `curl`
  and Node `fetch` reach the same host fine through the same proxy. The reset is
  not a certificate-trust problem (it persists with `ignoreHTTPSErrors`) and
  reproduces on other CDN-fronted hosts (e.g. `pypi.org`); the proxy logs no
  relay failure for the host. Run `scrape_demiplane.js` locally (or on a machine
  with direct egress) if you specifically want the browser-driven capture; use
  `extract_sheet_html.js` everywhere else.
