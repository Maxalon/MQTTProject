#!/usr/bin/env node
/**
 * Scrape a public Demiplane Nexus character sheet (client-side-rendered SPA)
 * with headless Chromium via Playwright.
 *
 * - PRIMARY: capture every JSON network response the page makes (the app's own
 *   API traffic) and write each one to its own file.
 * - FALLBACK: dump the fully rendered DOM (outerHTML) and the visible text.
 * - Retries once in headful mode (under Xvfb) if the sheet never renders.
 *
 * Run:  NODE_PATH=<dir-with-playwright> node scrape_demiplane.js
 */
'use strict';

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SHEET_URL =
  'https://app.demiplane.com/nexus/avatarlegends/character-sheet/457466eb-4025-4fdc-a7b1-d1e0ca41baad';
const CONFIRM_TEXT = 'Jian';
const OUT_DIR = path.resolve(__dirname); // script lives inside demiplane_dump/
const PROXY = process.env.HTTPS_PROXY || process.env.https_proxy || null;

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function slugify(s) {
  return s.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'response';
}

async function runAttempt({ headless, label }) {
  console.log(`\n=== Attempt "${label}" (headless=${headless}) ===`);
  const netLog = [];   // one entry per response
  const jsonFiles = []; // saved JSON payload files
  let jsonCounter = 0;

  const browser = await chromium.launch({
    headless,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    ...(PROXY ? { proxy: { server: PROXY } } : {}),
  });

  try {
    const context = await browser.newContext({
      userAgent: DESKTOP_UA,
      viewport: { width: 1440, height: 2200 },
    });
    const page = await context.newPage();

    page.on('response', (resp) => {
      const req = resp.request();
      const url = resp.url();
      const entry = {
        seq: netLog.length,
        method: req.method(),
        url,
        status: resp.status(),
        contentType: (resp.headers()['content-type'] || ''),
        resourceType: req.resourceType(),
      };
      netLog.push(entry);

      // Save every JSON body the page receives; the character payload is in here.
      if (!entry.contentType.includes('json')) return;
      const seq = ++jsonCounter;
      resp
        .body()
        .then((buf) => {
          const text = buf.toString('utf8');
          let parsed = null;
          try { parsed = JSON.parse(text); } catch { /* keep raw text */ }

          const u = new URL(url);
          // Prefer the GraphQL operation name as the label when present.
          let opName = '';
          try {
            const post = req.postData();
            if (post) {
              const pd = JSON.parse(post);
              opName = pd.operationName || (Array.isArray(pd) && pd[0] && pd[0].operationName) || '';
            }
          } catch { /* not JSON post data */ }

          const base = slugify(
            `${String(seq).padStart(3, '0')}_${u.hostname}${u.pathname}` + (opName ? `__${opName}` : '')
          );
          const file = path.join(OUT_DIR, `api_${label}_${base}.json`);
          fs.writeFileSync(file, parsed !== null ? JSON.stringify(parsed, null, 2) : text);
          jsonFiles.push({ file, url, status: entry.status, operationName: opName || undefined });
          entry.savedTo = path.basename(file);
        })
        .catch((e) => { entry.bodyError = String(e && e.message || e); });
    });

    console.log(`goto ${SHEET_URL}`);
    await page.goto(SHEET_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });

    // Wait for the SPA's background API traffic to settle (best effort).
    await page.waitForLoadState('networkidle', { timeout: 45_000 })
      .then(() => console.log('network idle reached'))
      .catch(() => console.log('network never fully idle (ok, continuing)'));

    // The real success signal: the character name appears in the rendered DOM.
    let rendered = false;
    try {
      await page.waitForFunction(
        (needle) => document.body && document.body.innerText.includes(needle),
        CONFIRM_TEXT,
        { timeout: 60_000 }
      );
      rendered = true;
      console.log(`confirmed: "${CONFIRM_TEXT}" is present in the rendered DOM`);
    } catch {
      console.log(`WARNING: "${CONFIRM_TEXT}" never appeared in the DOM`);
    }

    // Give any straggler API responses a moment to finish writing.
    await page.waitForTimeout(3_000);

    // FALLBACK dumps: full rendered DOM + visible text + screenshot.
    const html = await page.content();
    const text = await page.evaluate(() => document.body ? document.body.innerText : '');
    const htmlFile = path.join(OUT_DIR, `rendered_dom_${label}.html`);
    const textFile = path.join(OUT_DIR, `rendered_text_${label}.txt`);
    const shotFile = path.join(OUT_DIR, `screenshot_${label}.png`);
    fs.writeFileSync(htmlFile, html);
    fs.writeFileSync(textFile, text);
    await page.screenshot({ path: shotFile, fullPage: true }).catch(() => {});

    const netFile = path.join(OUT_DIR, `network_log_${label}.json`);
    fs.writeFileSync(netFile, JSON.stringify(netLog, null, 2));

    return { rendered, jsonFiles, htmlFile, textFile, shotFile, netFile, textLength: text.length };
  } finally {
    await browser.close();
  }
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  let result = await runAttempt({ headless: true, label: 'headless' });

  if (!result.rendered) {
    console.log('\nSheet did not render headless — retrying headful (needs an X display, e.g. xvfb-run)…');
    try {
      result = await runAttempt({ headless: false, label: 'headful' });
    } catch (e) {
      console.log(`headful attempt failed to launch: ${e.message}`);
    }
  }

  console.log('\n=== RESULTS ===');
  console.log(`Character text "${CONFIRM_TEXT}" rendered: ${result.rendered}`);
  console.log(`JSON API responses captured: ${result.jsonFiles.length}`);
  for (const j of result.jsonFiles) {
    console.log(`  ${j.file}\n    <- [${j.status}] ${j.url}${j.operationName ? `  (op: ${j.operationName})` : ''}`);
  }
  console.log(`Rendered DOM:   ${result.htmlFile}`);
  console.log(`Visible text:   ${result.textFile} (${result.textLength} chars)`);
  console.log(`Screenshot:     ${result.shotFile}`);
  console.log(`Network log:    ${result.netFile}`);

  const characterJson = result.jsonFiles.filter((j) => {
    try {
      const s = fs.readFileSync(j.file, 'utf8');
      return s.includes(CONFIRM_TEXT);
    } catch { return false; }
  });
  if (characterJson.length) {
    console.log(`\nAPI JSON containing "${CONFIRM_TEXT}" (the character payload):`);
    characterJson.forEach((j) => console.log(`  ${j.file}`));
    console.log('NOTE: primary approach (API JSON capture) yielded the character data.');
  } else if (result.rendered) {
    console.log(`\nNOTE: no API JSON contained "${CONFIRM_TEXT}"; the rendered DOM/text dump is the source of the character data.`);
  } else {
    console.log('\nNOTE: character data was NOT confirmed by either approach.');
  }
})();
