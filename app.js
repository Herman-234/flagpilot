/* FlagPilot — Toggle Wars Track 02
 * Static tool: builder -> CLI commands + JSON, SDK generator, traffic simulator,
 * live results panel, pre-flight checks. Dogfooded with the real Flagsmith JS SDK.
 * No backend, no secrets: the client-side Environment Key is public by design
 * (read-only, meant to be embedded in browser code).
 */
'use strict';

const DEFAULT_ENV_KEY = 'QFKBcgrVV2k8sPzG3uMA95';
const PROJECT_ID = 56985;
const API_BASE = 'https://api.flagsmith.com/api/v1';

/* ---------- helpers ---------- */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function slugify(s) {
  return String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'experiment_flag';
}

function getEnvKey() {
  return (localStorage.getItem('flagpilot_env_key') || DEFAULT_ENV_KEY).trim();
}

/* ---------- copy buttons ---------- */
async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    ta.remove();
  }
  if (btn) {
    const old = btn.textContent;
    btn.textContent = 'Copied ✓';
    setTimeout(() => { btn.textContent = old; }, 1600);
  }
}
document.querySelectorAll('.btn.copy').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = $(btn.getAttribute('data-copy'));
    if (target) copyText(target.textContent, btn);
  });
});

/* ---------- environment key field ---------- */
const envInput = $('envKey');
envInput.value = getEnvKey();
$('saveKey').addEventListener('click', () => {
  const v = envInput.value.trim();
  if (v) {
    localStorage.setItem('flagpilot_env_key', v);
    $('keySaved').hidden = false;
    setTimeout(() => { $('keySaved').hidden = true; }, 2000);
    initFlagsmith(); // re-init SDK against the new key
    renderSdkCode();
  }
});

/* ---------- dogfooding: Flagsmith JS SDK ---------- */
const CTA_VARIANTS = {
  control: {
    headline: 'From an idea to a running Flagsmith experiment in 2 minutes.',
    sub: 'The official setup prompt is 8 steps, ~136 lines, ~30 minutes of manual work. FlagPilot turns it into one plain-language form — then gives you copy-paste CLI commands, SDK code and a traffic simulator. A human reviews everything before anything runs.',
    button: 'Build my experiment ↓',
  },
  'variant-a': {
    headline: 'Stop copy-pasting a 136-line prompt. Ship your first A/B test in 2 minutes.',
    sub: 'One plain-language form turns your test idea into Flagsmith CLI commands, SDK code and a traffic simulator — with a human review step before anything runs.',
    button: 'Try the 2-minute builder ↓',
  },
  'variant-b': {
    headline: 'Your next A/B test is one form away.',
    sub: 'FlagPilot is the shortcut the official Flagsmith setup prompt wishes it had: describe the test, get the commands, review them, run them.',
    button: 'Start building ↓',
  },
};

function applyCta(variant) {
  const v = CTA_VARIANTS[variant] || CTA_VARIANTS.control;
  $('cta-headline').textContent = v.headline;
  $('cta-sub').textContent = v.sub;
  $('cta-button').textContent = v.button;
}

async function initFlagsmith() {
  try {
    const mod = await import('https://esm.sh/@flagsmith/flagsmith@12.6.0');
    const flagsmith = mod.default;
    await flagsmith.init({
      environmentID: getEnvKey(),
      enableEvents: true,
      cacheFlags: true,
      onChange: () => applyDogfood(flagsmith),
    });
    applyDogfood(flagsmith);
  } catch (e) {
    // SDK unavailable (offline / CDN blocked): defaults apply, app still works.
    console.warn('Flagsmith SDK not loaded, using defaults:', e);
    applyCta('control');
  }
}

function applyDogfood(flagsmith) {
  try {
    const all = flagsmith.getAllFlags() || {};
    // flagpilot_cta — multivariate; absent flag => control defaults.
    let variant = 'control';
    if (all.flagpilot_cta) {
      const val = flagsmith.getValue('flagpilot_cta');
      if (typeof val === 'string' && CTA_VARIANTS[val]) variant = val;
    }
    applyCta(variant);
    // results_panel — boolean; absent flag => panel stays visible (default on).
    const panel = $('resultsSection');
    if (all.results_panel) {
      panel.style.display = flagsmith.hasFeature('results_panel') ? '' : 'none';
    } else {
      panel.style.display = '';
    }
  } catch (e) {
    console.warn('Dogfood apply failed, defaults kept:', e);
    applyCta('control');
  }
}

/* ---------- builder ---------- */
function currentSpec() {
  const variations = [
    { label: $('fVarALabel').value.trim() || 'Variation A', key: $('fVarAKey').value.trim() || 'control' },
    { label: $('fVarBLabel').value.trim() || 'Variation B', key: $('fVarBKey').value.trim() || 'variant-a' },
  ];
  const cLabel = $('fVarCLabel').value.trim();
  const cKey = $('fVarCKey').value.trim();
  if (cLabel || cKey) variations.push({ label: cLabel || 'Variation C', key: cKey || 'variant-b' });
  return {
    test: $('fTest').value.trim() || 'Experiment',
    flag: slugify($('fFlag').value),
    variations,
    event: $('fEvent').value.trim(),
    traffic: Math.max(1, Math.min(100, parseInt($('fTraffic').value, 10) || 100)),
    expName: $('fExpName').value.trim() || 'Experiment',
    envName: $('fEnv').value,
  };
}

function buildCli(spec) {
  const lines = [
    '# 1. Log in and bind this terminal to your Flagsmith project/environment',
    '#    (run once; the CLI stores the credentials locally)',
    'flagsmith login',
    `flagsmith init --project FlagPilot --environment ${getEnvKey()}`,
    '',
    '# 2. Create the multivariate flag (control first, then every variation)',
    '#    Every variation NEEDS a key — one without a key records no exposures.',
    `#    'control' is the reserved key for the control variation.`,
    `flagsmith feature create ${spec.flag} --value control --enabled`,
  ];
  spec.variations.forEach((v) => {
    lines.push(`flagsmith feature variant add ${spec.flag} --value "${v.label.replace(/"/g, '\\"')}" --key ${v.key} --weight 0`);
  });
  lines.push('', '# 3. Verify the flag and note its numeric ID (needed for the experiment JSON below)');
  lines.push(`flagsmith feature get ${spec.flag} --json`);
  return lines.join('\n');
}

function buildMetricJson(spec) {
  return JSON.stringify({
    name: `${spec.test} conversion`,
    event_name: spec.event,
  }, null, 2);
}

function buildExperimentJson(spec) {
  return JSON.stringify({
    name: spec.expName,
    feature: '<FEATURE_ID — from `flagsmith feature get ' + spec.flag + ' --json`>',
    metrics: ['<METRIC_ID — from the metric creation response in step 2>'],
    traffic_percentage: spec.traffic,
  }, null, 2);
}

$('builderForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const spec = currentSpec();
  $('outCli').textContent = buildCli(spec);
  $('outMetric').textContent = buildMetricJson(spec);
  $('outExperiment').textContent = buildExperimentJson(spec);
  $('builderOutput').hidden = false;
  document.querySelectorAll('#builderOutput .btn.copy').forEach((b) => { b.disabled = true; });
  document.querySelectorAll('.review').forEach((c) => { c.checked = false; });
  validatePreflight();
  $('builderOutput').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.querySelectorAll('.review').forEach((c) => {
  c.addEventListener('change', () => {
    const all = [...document.querySelectorAll('.review')].every((x) => x.checked);
    document.querySelectorAll('#builderOutput .btn.copy').forEach((b) => { b.disabled = !all; });
  });
});

/* ---------- SDK generator ---------- */
let currentTab = 'js';
function sdkTemplates(spec) {
  const key = getEnvKey();
  const js = `// JavaScript / React — @flagsmith/flagsmith 12.4.0+
// Docs: https://docs.flagsmith.com/experimentation/run-an-experiment
import flagsmith from '@flagsmith/flagsmith';

await flagsmith.init({
  environmentID: '${key}',
  enableEvents: true,
});

await flagsmith.identify('user_42'); // <-- use your real user id

// Exposure: evaluating the experiment flag enrols the user in the results.
const flag = flagsmith.getExperimentFlag('${spec.flag}');
// Render based on flag.value: ${spec.variations.map((v) => `'${v.key}'`).join(' / ')}

// Conversion: the event name MUST match your metric exactly (case-sensitive).
flagsmith.trackEvent('${spec.event}', { value: 1 });

// Flush buffered events before the page unloads / the app exits.
window.addEventListener('beforeunload', () => flagsmith.flushEvents());`;
  const py = `# Python — flagsmith 6.3.0+
# Docs: https://docs.flagsmith.com/experimentation/run-an-experiment
from flagsmith import Flagsmith

flagsmith = Flagsmith(environment_key='${key}')

# Identify the user (exposures and conversions are joined per identity).
flagsmith.identify('user_42')  # <-- use your real user id

# Exposure: evaluating the experiment flag enrols the user in the results.
flag = flagsmith.get_experiment_flag('${spec.flag}', 'user_42')
# Render based on flag.value: ${spec.variations.map((v) => `'${v.key}'`).join(' / ')}

# Conversion: the event name MUST match your metric exactly (case-sensitive).
flagsmith.track_event('${spec.event}', 'user_42', {'value': 1})

# Flush buffered events before the app exits.
flagsmith.flush_events()`;
  const node = `// Node.js — @flagsmith/nodejs 9.5.0 (the older flagsmith-nodejs package CANNOT send events)
// Docs: https://docs.flagsmith.com/experimentation/run-an-experiment
import Flagsmith from '@flagsmith/nodejs';

const flagsmith = new Flagsmith({ environmentKey: '${key}', enableEvents: true });
await flagsmith.init();

await flagsmith.identify('user_42'); // <-- use your real user id

// Exposure: evaluating the experiment flag enrols the user in the results.
const flag = await flagsmith.getExperimentFlag('${spec.flag}', 'user_42');
// Render based on flag.value: ${spec.variations.map((v) => `'${v.key}'`).join(' / ')}

// Conversion: the event name MUST match your metric exactly (case-sensitive).
flagsmith.trackEvent('${spec.event}', 'user_42', { value: 1 });

// Flush buffered events before the app exits.
await flagsmith.flushEvents();`;
  return { js, py, node };
}

function renderSdkCode() {
  $('sdkCode').textContent = sdkTemplates(currentSpec())[currentTab];
}
document.querySelectorAll('.tab').forEach((t) => {
  t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active'));
    t.classList.add('active');
    currentTab = t.getAttribute('data-tab');
    renderSdkCode();
  });
});
['fTest', 'fFlag', 'fVarALabel', 'fVarAKey', 'fVarBLabel', 'fVarBKey', 'fVarCLabel', 'fVarCKey', 'fEvent', 'fTraffic', 'fExpName', 'fEnv'].forEach((id) => {
  $(id).addEventListener('input', () => { renderSdkCode(); validatePreflight(); });
});

/* ---------- traffic simulator ---------- */
$('genSim').addEventListener('click', () => {
  const spec = currentSpec();
  const users = Math.max(10, Math.min(5000, parseInt($('simUsers').value, 10) || 300));
  const convA = Math.max(0, Math.min(100, parseFloat($('simConvA').value) || 0)) / 100;
  const convB = Math.max(0, Math.min(100, parseFloat($('simConvB').value) || 0)) / 100;
  const code = `// FlagPilot traffic simulator — generated, run it, then check live results.
// npm i @flagsmith/nodejs@9.5.0
// node simulate.mjs
import Flagsmith from '@flagsmith/nodejs';

const flagsmith = new Flagsmith({ environmentKey: '${getEnvKey()}', enableEvents: true });
await flagsmith.init();

const USERS = ${users};
const FLAG = '${spec.flag}';
const EVENT = '${spec.event}';
// Conversion probability per variation (edit to taste):
const CONVERSION = { ${spec.variations.map((v, i) => `'${v.key}': ${i === 0 ? convA : convB}`).join(', ')} };

let conversions = 0;
for (let i = 0; i < USERS; i++) {
  const id = \`sim-user-\${i}\`;
  await flagsmith.identify(id);
  // Exposure: evaluating the experiment flag enrols this identity.
  const flag = await flagsmith.getExperimentFlag(FLAG, id);
  const variant = flag?.value || '${spec.variations[0].key}';
  if (Math.random() < (CONVERSION[variant] ?? ${convA})) {
    flagsmith.trackEvent(EVENT, id, { value: 1 });
    conversions++;
  }
  if (i % 50 === 0) console.log(\`\${i}/\${USERS} users simulated…\`);
}
await flagsmith.flushEvents();
console.log(\`Done: \${USERS} users, \${conversions} conversions. Check the Flagsmith dashboard — results appear within minutes.\`);`;
  $('simCode').textContent = code;
  $('simWrap').hidden = false;
});

/* ---------- live results ---------- */
$('fetchResults').addEventListener('click', async () => {
  const expId = $('expId').value.trim();
  const out = $('resultsOut');
  const err = $('resultsError');
  out.hidden = true; err.hidden = true;
  if (!expId) {
    $('resultsEmpty').hidden = false;
    return;
  }
  $('resultsEmpty').hidden = true;
  out.hidden = false;
  out.innerHTML = '<p class="hint">Fetching live results from the Flagsmith API…</p>';
  const url = `${API_BASE}/environments/${encodeURIComponent(getEnvKey())}/experiments/${encodeURIComponent(expId)}/results/`;
  try {
    const res = await fetch(url, { headers: { 'X-Environment-Key': getEnvKey(), Accept: 'application/json' } });
    if (!res.ok) {
      throw new Error(`Flagsmith API returned HTTP ${res.status} ${res.statusText}. The experiment may not exist, results may not be computed yet, or this environment key cannot read results — check the dashboard link above. Results refresh at most once every 5 minutes.`);
    }
    const data = await res.json();
    out.innerHTML = renderResults(data);
  } catch (e) {
    out.hidden = true;
    err.hidden = false;
    err.textContent = 'Could not fetch live results: ' + (e && e.message ? e.message : String(e)) +
      '\n\nThis can also be a browser CORS block — the Flagsmith dashboard always shows the same numbers. No fake numbers are shown here on purpose.';
  }
});

function renderResults(data) {
  // Normalise the several shapes the API can return.
  let rows = [];
  if (Array.isArray(data)) rows = data;
  else if (Array.isArray(data.results)) rows = data.results;
  else if (Array.isArray(data.variations)) rows = data.variations;
  else if (data && typeof data === 'object') rows = [data];
  const pick = (r, names) => {
    for (const n of names) if (r[n] !== undefined && r[n] !== null) return r[n];
    return '—';
  };
  if (!rows.length) {
    return '<p class="hint">The API answered, but there are no computed results yet. Traffic may still be arriving, or results have not been computed — press Refresh in the Flagsmith dashboard (at most once every 5 minutes) and try again.</p><pre>' + esc(JSON.stringify(data, null, 2)) + '</pre>';
  }
  let html = '<table class="results-table"><thead><tr><th>Variation</th><th>Exposures</th><th>Conversions</th><th>Conversion rate</th><th>Win probability</th></tr></thead><tbody>';
  let best = null; let bestProb = -1;
  const parsed = rows.map((r) => {
    const probRaw = pick(r, ['probability_to_win', 'win_probability', 'probability', 'p_win']);
    const prob = typeof probRaw === 'number' ? probRaw : (typeof probRaw === 'string' && probRaw.endsWith('%') ? parseFloat(probRaw) / 100 : null);
    if (prob !== null && prob > bestProb) { bestProb = prob; best = r; }
    return {
      label: pick(r, ['variation', 'key', 'label', 'name', 'variant']),
      exposures: pick(r, ['exposures', 'exposure_count', 'n', 'sample_size']),
      conversions: pick(r, ['conversions', 'conversion_count', 'converted']),
      rate: pick(r, ['conversion_rate', 'rate', 'cr']),
      prob,
    };
  });
  parsed.forEach((p) => {
    const isBest = best && p.label === pick(best, ['variation', 'key', 'label', 'name', 'variant']) && p.prob !== null && p.prob >= 0.95;
    html += `<tr><td>${esc(String(p.label))}${isBest ? ' <span class="winner">★ likely winner</span>' : ''}</td><td>${esc(String(p.exposures))}</td><td>${esc(String(p.conversions))}</td><td>${esc(String(typeof p.rate === 'number' ? (p.rate * 100).toFixed(2) + '%' : p.rate))}</td><td>${esc(p.prob === null ? '—' : (p.prob * 100).toFixed(1) + '%')}</td></tr>`;
  });
  html += '</tbody></table>';
  html += '<p class="hint">Live data from the Flagsmith API — not simulated. A variation is only a winner when its win probability is high (≥95% is the usual bar) and the sample is big enough.</p>';
  html += '<details><summary class="hint">Raw API response</summary><pre>' + esc(JSON.stringify(data, null, 2)) + '</pre></details>';
  return html;
}

/* ---------- pre-flight checks ---------- */
function validatePreflight() {
  const spec = currentSpec();
  const items = document.querySelectorAll('#preflight li');
  const flagOk = /^[a-z][a-z0-9_-]*$/.test(spec.flag);
  const keys = spec.variations.map((v) => v.key);
  const keysOk = keys.every((k) => k) && new Set(keys).size === keys.length &&
    keys.filter((k) => k === 'control').length <= 1 &&
    (spec.variations[0].key === 'control' || !keys.includes('control') || spec.variations.findIndex((v) => v.key === 'control') === 0);
  const eventOk = !!spec.event;
  const set = (name, ok) => {
    const li = document.querySelector(`#preflight li[data-check="${name}"]`);
    if (li) li.classList.toggle('bad', !ok);
  };
  set('flagname', flagOk);
  set('varkeys', keysOk);
  set('event', eventOk);
}

$('checkWarehouse').addEventListener('click', async () => {
  const out = $('warehouseOut');
  out.textContent = 'Checking…';
  try {
    const res = await fetch(`${API_BASE}/environments/${encodeURIComponent(getEnvKey())}/warehouse-connections/`, {
      headers: { 'X-Environment-Key': getEnvKey(), Accept: 'application/json' },
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const list = Array.isArray(data) ? data : (data.results || []);
    out.textContent = list.length
      ? `Connected ✓ (${list.length} warehouse connection${list.length > 1 ? 's' : ''}) — results can be computed.`
      : 'No warehouse connected — results CANNOT be computed until one is connected.';
  } catch (e) {
    out.textContent = 'Could not verify from the browser (the API may need CLI auth or the browser blocked the call). Check it in the dashboard: Environments → your environment → Warehouse.';
  }
});

/* ---------- boot ---------- */
renderSdkCode();
validatePreflight();
initFlagsmith();
