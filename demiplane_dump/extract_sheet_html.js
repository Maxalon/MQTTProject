#!/usr/bin/env node
/**
 * Browser-free Demiplane character-sheet extractor.
 *
 * The Nexus character sheet is a Next.js app that SERVER-RENDERS the character
 * payload into the initial HTML (inside the React Server Component "flight"
 * stream, self.__next_f.push([...])). So the full character definition can be
 * pulled with a single HTTP GET — no headless Chromium required. This is the
 * companion to scrape_demiplane.js and the path that works when a browser
 * cannot reach the site (e.g. behind a TLS-terminating egress proxy that
 * resets Chromium's connections).
 *
 * It writes, into this directory:
 *   - character_<slug>.json    the structured character payload (the prize)
 *   - rendered_text_<slug>.txt the readable prose (backstory, history answers)
 *   - flight_raw_<slug>.txt    the full decoded flight stream (for debugging)
 *
 * Usage:
 *   node extract_sheet_html.js [sheet-url]
 *   node extract_sheet_html.js --html path/to/saved.html   # parse a local file
 *
 * Honors HTTPS_PROXY (via Node's env proxy support). All outputs are
 * git-ignored data dumps and stay local.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_URL =
  'https://app.demiplane.com/nexus/avatarlegends/character-sheet/457466eb-4025-4fdc-a7b1-d1e0ca41baad';
const OUT_DIR = path.resolve(__dirname);

function slugify(s) {
  return (s || 'sheet').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'sheet';
}

// Concatenate every self.__next_f.push([<n>,"..."]) chunk into the raw flight stream.
function decodeFlight(html) {
  const re = /self\.__next_f\.push\(\[\d+,\s*"((?:[^"\\]|\\.)*)"\s*\]\)/g;
  let m;
  let flight = '';
  let chunks = 0;
  while ((m = re.exec(html)) !== null) {
    try {
      flight += JSON.parse('"' + m[1] + '"');
      chunks++;
    } catch {
      /* a chunk that will not parse in isolation — skip it */
    }
  }
  return { flight, chunks };
}

// The flight is a series of "id:payload\n" rows. Map row-id -> raw payload so we
// can resolve "$<id>" references (e.g. the backstory is stored as a "$41" ref).
function indexFlightRows(flight) {
  const rows = {};
  const re = /(^|\n)([0-9a-f]+):/g;
  let m;
  const marks = [];
  while ((m = re.exec(flight)) !== null) {
    marks.push({ id: m[2], start: m.index + m[1].length + m[2].length + 1 });
  }
  for (let i = 0; i < marks.length; i++) {
    const end = i + 1 < marks.length ? marks[i + 1].start - marks[i + 1].id.length - 1 : flight.length;
    rows[marks[i].id] = flight.slice(marks[i].start, end).replace(/\n$/, '');
  }
  return rows;
}

// Extract the balanced-brace JSON object that starts at the given "{" index,
// respecting string literals and escapes.
function readObjectAt(str, startBrace) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = startBrace; i < str.length; i++) {
    const c = str[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return str.slice(startBrace, i + 1);
    }
  }
  return null;
}

function extractCharacter(flight) {
  const key = '"characterSheetContent"';
  const at = flight.indexOf(key);
  if (at === -1) return null;
  const objStart = flight.lastIndexOf('{', at);
  const raw = readObjectAt(flight, objStart);
  if (!raw) return null;
  let props;
  try {
    props = JSON.parse(raw);
  } catch {
    return null;
  }
  // Resolve the backstory "$41"-style reference to the actual prose, if present.
  const rows = indexFlightRows(flight);
  const engines = props?.characterSheetContent?.character?.data?.engines;
  if (Array.isArray(engines)) {
    for (const eng of engines) {
      if (typeof eng.value === 'string' && /^\$[0-9a-f]+$/.test(eng.value)) {
        const refId = eng.value.slice(1);
        const rowText = rows[refId];
        if (rowText != null) {
          // "T<hexlen>,<text>" rows carry a length prefix before the payload.
          const tMatch = rowText.match(/^T[0-9a-f]+,([\s\S]*)$/);
          eng.value = tMatch ? tMatch[1] : rowText;
        }
      }
    }
  }
  return props;
}

// Pull the human-readable prose out of the flight (drop RSC scaffolding rows).
function readableText(flight) {
  return flight
    .split('\n')
    .filter((l) => {
      const t = l.trim();
      if (!t) return false;
      if (/^[0-9a-f]+:[A-Z$\[]/.test(t)) return false; // type/module/ref rows
      if (/_next\/static\/chunks/.test(t)) return false;
      if (/^[0-9a-f]+:\{/.test(t)) return false; // raw JSON model rows
      return true;
    })
    .join('\n');
}

async function loadHtml() {
  const htmlFlagIdx = process.argv.indexOf('--html');
  if (htmlFlagIdx !== -1) {
    const p = process.argv[htmlFlagIdx + 1];
    return { html: fs.readFileSync(p, 'utf8'), source: p };
  }
  const url = process.argv[2] || DEFAULT_URL;
  const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'demiplane-dump/1.0' } });
  if (!res.ok) throw new Error(`GET ${url} -> HTTP ${res.status}`);
  return { html: await res.text(), source: url };
}

(async () => {
  // Node reads HTTPS_PROXY for fetch only when this is set (Node >= 22.21).
  if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
    console.log('note: set NODE_USE_ENV_PROXY=1 so Node fetch honors HTTPS_PROXY');
  }
  const { html, source } = await loadHtml();
  console.log(`source:        ${source}`);
  console.log(`html bytes:    ${html.length}`);

  const { flight, chunks } = decodeFlight(html);
  console.log(`flight chunks: ${chunks}  (${flight.length} bytes decoded)`);

  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  const props = extractCharacter(flight);
  const character = props?.characterSheetContent?.character || null;
  const slug = slugify(character?.name || title.split(' ')[0] || 'sheet');

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const textFile = path.join(OUT_DIR, `rendered_text_${slug}.txt`);
  const flightFile = path.join(OUT_DIR, `flight_raw_${slug}.txt`);
  fs.writeFileSync(textFile, readableText(flight));
  fs.writeFileSync(flightFile, flight);

  let jsonFile = null;
  if (props) {
    jsonFile = path.join(OUT_DIR, `character_${slug}.json`);
    fs.writeFileSync(jsonFile, JSON.stringify(props, null, 2));
  }

  console.log('\n=== RESULTS ===');
  console.log(`title:            ${title}`);
  if (character) {
    const engines = character.data?.engines || [];
    const playbook = engines.find((e) => /tabula\/playbook\//.test(e.name || ''));
    console.log(`character:        ${character.name}  (id ${character.id}, uuid ${character.uuid})`);
    console.log(`owner:            ${character.user?.username}   nexus: ${character.nexus?.slug}`);
    console.log(`sheet slug:       ${character.selected_sheet_slug}`);
    if (playbook) console.log(`playbook:         ${playbook.name}`);
    console.log(`engine entries:   ${engines.length}`);
    console.log(`structured JSON:  ${jsonFile}`);
  } else {
    console.log('structured character JSON: NOT FOUND (page shape changed?)');
  }
  console.log(`readable text:    ${textFile}`);
  console.log(`raw flight:       ${flightFile}`);
  if (props?.streamEnginesUrl) {
    console.log(`\nlive stat values (balance/fatigue/conditions) come from the`);
    console.log(`stream-engines API: ${props.streamEnginesUrl}`);
    console.log('(engine ids are in character.data.engineCacheIdsBySource in the JSON).');
  }
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
