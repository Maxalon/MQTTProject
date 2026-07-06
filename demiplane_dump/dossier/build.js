#!/usr/bin/env node
/**
 * Build the self-contained character dossier (index.html) from character.json
 * and styles.css. No network, no dependencies:
 *
 *   node build.js
 *
 * character.json is the structured character data extracted from the public
 * Demiplane Nexus sheet (see ../extract_sheet_html.js). index.html inlines the
 * CSS and a small canvas script for the house seal, so it opens straight from
 * the filesystem in any browser.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'character.json'), 'utf8'));

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---- structure the backstory into chapters (intro lines live in the hero) ----
const HEADERS = new Set(['The house that could not move', 'The fall', 'The wall that became a cage', 'Now', 'If the era changes']);
const sections = [];
let cur = null;
for (const raw of data.backstory.split('\n')) {
  const line = raw.trim();
  if (!line) continue;
  if (HEADERS.has(line)) { cur = { head: line, paras: [] }; sections.push(cur); continue; }
  if (!cur) continue; // Jian / pronouns / Name / Sigil — already shown in the hero
  cur.paras.push(line);
}
let eraNote = null;
const eraIdx = sections.findIndex((s) => s.head === 'If the era changes');
if (eraIdx !== -1) {
  const s = sections.splice(eraIdx, 1)[0];
  eraNote = { head: s.head, prose: s.paras.filter((p) => !/→/.test(p)), bullets: s.paras.filter((p) => /→/.test(p)) };
}

const backstoryHTML = sections.map((s) => `
        <section class="chapter">
          <h3 class="chapter-head">${esc(s.head)}</h3>
          ${s.paras.map((p) => `<p>${esc(p)}</p>`).join('\n          ')}
        </section>`).join('\n');

const eraHTML = eraNote ? `
        <aside class="gmnote" aria-label="Portability note">
          <p class="gmnote-eyebrow">Portability &middot; ${esc(eraNote.head)}</p>
          ${eraNote.prose.map((p) => `<p>${esc(p)}</p>`).join('\n          ')}
          <ul class="swaps">
            ${eraNote.bullets.map((b) => { const [k, v] = b.split('→'); return `<li><span class="swap-from">${esc(k.trim())}</span><span class="arrow">&rarr;</span><span class="swap-to">${esc(v.trim())}</span></li>`; }).join('\n            ')}
          </ul>
        </aside>` : '';

const historyHTML = data.history.map((h, i) => `
        <div class="qa">
          <div class="qa-mark"><span class="qa-num">${String(i + 1).padStart(2, '0')}</span><span class="qa-kicker">${esc(h.kicker)}</span></div>
          <p class="qa-body">${esc(h.body)}</p>
        </div>`).join('\n');

const specs = [
  ['Playbook', data.playbook], ['Training', data.training], ['Fighting style', data.fighting_style],
  ['Era', data.era], ['Hometown', data.hometown], ['Demeanor', data.demeanor],
];

const updatedNice = String(data.updated).slice(0, 10);
const pf = data.playbook_feature;
const progressPips = [0, 1, 2, 3].map((i) => `<i class="pip${i < pf.progress ? ' on' : ''}"></i>`).join('');

const html = `<title>${esc(data.name)} — Avatar Legends Character Dossier</title>
<style>
${fs.readFileSync(path.join(DIR, 'styles.css'), 'utf8')}
</style>
<div class="page">
  <canvas id="grain" aria-hidden="true"></canvas>

  <header class="topbar">
    <span class="brand">Avatar&nbsp;Legends <span class="sep">/</span> Character&nbsp;Dossier</span>
    <span class="topbar-right">
      <span class="era-tag">${esc(data.era)}</span>
      <button id="theme" class="theme-toggle" type="button" aria-label="Toggle light and dark theme">
        <span class="theme-dot"></span><span class="theme-label">Theme</span>
      </button>
    </span>
  </header>

  <main>
    <section class="hero">
      <div class="hero-text">
        <p class="eyebrow">${esc(data.playbook)} <span class="eyebrow-dot">&bull;</span> Earthbender</p>
        <h1 class="name">Jian</h1>
        <p class="name-gloss"><span class="han">坚</span><span class="reading">ji&#257;n &middot; steadfast, solid, unyielding</span></p>
        <p class="concept">They/them &middot; a fallen noble house of Ba&nbsp;Sing&nbsp;Se &mdash; a Hammer who learned to become a wall, and is still deciding, every time, exactly how hard to hit.</p>
        <div class="pronoun-row">
          <span class="tag">${esc(data.pronouns)}</span>
          <span class="tag">Level ${esc(data.level)}</span>
          <span class="tag tag-owner">@${esc(data.owner)}</span>
        </div>
      </div>
      <figure class="seal">
        <canvas id="sigil" width="320" height="320" role="img" aria-label="House seal: a key-fret ring around the character 坚"></canvas>
        <figcaption>${esc(data.sigil)}</figcaption>
      </figure>
    </section>

    <section class="specstrip" aria-label="At a glance">
      ${specs.map(([k, v]) => `<div class="spec"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n      ')}
    </section>

    <div class="dossier">
      <div class="col-main">
        <section class="block">
          <p class="section-eyebrow">Look</p>
          <p class="lede">${esc(data.look)}.</p>
        </section>

        <section class="block">
          <p class="section-eyebrow">In their own words</p>
          <h2 class="section-title">History</h2>
          <p class="section-note">Four answers to The&nbsp;Hammer&rsquo;s history questions. Kickers are descriptive labels.</p>
          <div class="qa-list">
${historyHTML}
          </div>
        </section>

        <section class="block">
          <p class="section-eyebrow">The long record</p>
          <h2 class="section-title">Backstory</h2>
          <div class="longread">
${backstoryHTML}
${eraHTML}
          </div>
        </section>
      </div>

      <aside class="col-rail" aria-label="Character sheet">
        <div class="card feature">
          <p class="card-eyebrow">Playbook feature</p>
          <h3 class="card-title">${esc(pf.name)}</h3>
          <dl class="kv">
            <div><dt>Adversary</dt><dd>${esc(pf.adversary)}</dd></div>
            <div><dt>Goal</dt><dd>${esc(pf.goal)}</dd></div>
            <div><dt>Progress</dt><dd><span class="pips">${progressPips}</span> ${esc(pf.progress)}</dd></div>
          </dl>
        </div>

        <div class="card">
          <p class="card-eyebrow">Moves</p>
          <ul class="linelist">
            ${data.moves.map((m) => `<li><span class="li-mark"></span>${esc(m)}</li>`).join('\n            ')}
          </ul>
        </div>

        <div class="card">
          <p class="card-eyebrow">Techniques</p>
          <ul class="chiplist">
            ${data.techniques.map((t) => `<li><span class="chip-name">${esc(t.name)}</span><span class="chip lvl-${esc(t.level.toLowerCase())}">${esc(t.level)}</span></li>`).join('\n            ')}
          </ul>
          <p class="card-foot">Protect is universal; Earth&nbsp;Armor is an earthbending technique.</p>
        </div>

        <div class="card">
          <p class="card-eyebrow">Backgrounds</p>
          <div class="pillrow">
            ${data.backgrounds.map((b) => `<span class="pill">${esc(b)}</span>`).join('\n            ')}
          </div>
        </div>

        <div class="card">
          <p class="card-eyebrow">Ratings</p>
          <ul class="stats">
            ${data.stats.map((s) => s === 'Passion'
              ? `<li class="stat-boost"><span>${esc(s)}</span><i class="boost">boost +1</i></li>`
              : `<li><span>${esc(s)}</span><i class="stat-dash">&mdash;</i></li>`).join('\n            ')}
          </ul>
          <p class="card-foot">Exact ratings are computed by Demiplane&rsquo;s engine and weren&rsquo;t captured &mdash; only the Passion boost is recorded in the sheet data.</p>
        </div>

        <div class="card">
          <p class="card-eyebrow">Balance &amp; Conditions</p>
          <p class="card-line">Tracks a <strong>Balance</strong> between Center and two principles, a <strong>Fatigue</strong> track, and five Conditions:</p>
          <div class="pillrow subtle">
            ${data.conditions.map((c) => `<span class="pill ghost">${esc(c)}</span>`).join('\n            ')}
          </div>
          <p class="card-foot">Current marks are engine-computed live values (not captured in this dump).</p>
        </div>

        <div class="card record">
          <p class="card-eyebrow">Record</p>
          <dl class="kv mono">
            <div><dt>Character ID</dt><dd>${esc(data.id)}</dd></div>
            <div><dt>UUID</dt><dd class="wrap">${esc(data.uuid)}</dd></div>
            <div><dt>Nexus</dt><dd>${esc(data.nexus)}</dd></div>
            <div><dt>Sheet</dt><dd>${esc(data.sheet)}</dd></div>
            <div><dt>Owner</dt><dd>@${esc(data.owner)}</dd></div>
            <div><dt>Updated</dt><dd>${esc(updatedNice)}</dd></div>
          </dl>
        </div>
      </aside>
    </div>

    <footer class="page-foot">
      <p class="foot-lead">Captured browser-free from the public sheet &mdash; the Nexus page server-renders the full character payload, so a single HTTP request returns everything above.</p>
      <p class="foot-meta">Source: ${esc(data.source_url)}</p>
    </footer>
  </main>
</div>

<script>
  (function () {
    var root = document.documentElement;
    var btn = document.getElementById('theme');
    if (btn) btn.addEventListener('click', function () {
      var cur = root.getAttribute('data-theme');
      var isDark = cur ? cur === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      root.setAttribute('data-theme', isDark ? 'light' : 'dark');
    });

    var c = document.getElementById('sigil');
    if (c && c.getContext) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), S = 320;
      c.width = S * dpr; c.height = S * dpr; c.style.width = S + 'px'; c.style.height = S + 'px';
      var g = c.getContext('2d'); g.scale(dpr, dpr);
      var cx = S / 2, cy = S / 2, gold = '#c7a24c', goldDim = 'rgba(199,162,76,0.45)';
      function ring(r, w, col) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.lineWidth = w; g.strokeStyle = col; g.stroke(); }
      g.beginPath(); g.arc(cx, cy, 150, 0, Math.PI * 2); g.fillStyle = '#0f1315'; g.fill();
      ring(148, 2, goldDim); ring(120, 1, goldDim);
      var teeth = 32, rMid = 134;
      for (var i = 0; i < teeth; i++) {
        var a = (i / teeth) * Math.PI * 2;
        g.save(); g.translate(cx + Math.cos(a) * rMid, cy + Math.sin(a) * rMid); g.rotate(a + Math.PI / 2);
        g.strokeStyle = gold; g.lineWidth = 1.4; g.lineJoin = 'miter';
        g.beginPath(); g.moveTo(-6, -5); g.lineTo(6, -5); g.lineTo(6, 5); g.lineTo(-2, 5); g.lineTo(-2, 0); g.lineTo(2, 0); g.stroke();
        g.restore();
      }
      ring(100, 1, goldDim);
      g.fillStyle = gold; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 118px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
      g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 8; g.shadowOffsetY = 2;
      g.fillText('\\u575A', cx, cy + 4);
    }

    var gn = document.getElementById('grain');
    if (gn && gn.getContext) {
      function paintGrain() {
        var w = gn.width = window.innerWidth, h = gn.height = window.innerHeight, ctx = gn.getContext('2d');
        var img = ctx.createImageData(w, h), d = img.data;
        for (var i = 0; i < d.length; i += 4) { var v = (Math.random() * 255) | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 8; }
        ctx.putImageData(img, 0, 0);
      }
      try { paintGrain(); } catch (e) {}
      var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { try { paintGrain(); } catch (e) {} }, 250); });
    }
  })();
</script>`;

fs.writeFileSync(path.join(DIR, 'index.html'), html);
console.log('wrote index.html:', html.length, 'bytes');
