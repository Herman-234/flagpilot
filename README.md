# FlagPilot — from a prompt to a running Flagsmith experiment in 2 minutes

**Toggle Wars (WeMakeDevs × Flagsmith) — Track 02: AI Agents and Feature Flags.**

Live demo: https://herman-234.github.io/flagpilot/

## The problem

Running your first A/B test with Flagsmith Experimentation means following the
[official setup prompt for coding agents](https://docs.flagsmith.com/experimentation/set-up-with-a-coding-agent):
8 steps, ~136 lines of instructions, plus back-and-forth with a coding agent —
about 30 minutes of manual work, with traps along the way (a variation without
a key records no exposures, event names are case-sensitive, the warehouse must
be connected, and the MCP server cannot start experiments).

A developer who just wants to "test two button copies" gives up before starting.

## What FlagPilot does

A static web tool. Fill in one plain-language form — what are you testing,
variation A/B (+optional C), the success event, the traffic split — and get:

1. **Experiment builder** → copy-paste Flagsmith CLI commands (`feature create`,
   `feature variant add`) plus ready JSON bodies for the metric and the
   experiment — behind a **human review checklist** (you tick four boxes
   before the copy buttons unlock; a human approves every change, as Track 02
   requires).
2. **SDK code generator** (JavaScript/React, Python, Node.js tabs) — init +
   exposure (`getExperimentFlag`) + conversion (`trackEvent`) + event flush,
   with your environment key inserted.
3. **Traffic simulator generator** — a Node.js script using
   `@flagsmith/nodejs` 9.5.0 that simulates a few hundred unique users with
   configurable conversion rates, so results appear in minutes.
4. **Live results panel** — paste an experiment ID and fetch statistical
   results straight from the Flagsmith API with your environment key. If no
   experiment exists yet, the panel says so — **no fake or simulated numbers
   are ever shown as live**.
5. **Pre-flight checks** — the traps from the official setup prompt, validated
   live (variation keys, `control` reserved, event case-sensitivity, SDK
   versions, warehouse connection).

## Dogfooding

This page eats its own cooking. It initialises the real Flagsmith JS SDK
(`@flagsmith/flagsmith` 12.6.0 via CDN) with the project's client-side
environment key and reads two real flags:

- `flagpilot_cta` (multivariate: `control` / `variant-a` / `variant-b`) —
  controls the hero headline and button copy.
- `results_panel` (boolean) — gates the live results panel.

**The flags do not need to exist for the page to work.** If they are absent,
sensible defaults apply and nothing breaks or goes blank.

## How Flagsmith fits

- Flags are the core of the tool: the builder creates multivariate flags, the
  SDK generator instruments them, the simulator drives them, the results panel
  reads their experiment statistics.
- The official setup prompt is credited, not replaced: FlagPilot automates its
  steps into a form for developers who don't want to drive a coding agent.
- Track 02 mapping: CLI/API ✓ · saves real time (~30 min → ~2 min) ✓ ·
  human approves changes ✓ · clear output ✓.

## How to use

1. Open the live demo and paste your own client-side environment key in the
   top bar (the demo key is a public, read-only key by design).
2. Fill in the builder form → **Generate commands** → tick the review
   checklist → copy the CLI commands and run them in your terminal after
   `flagsmith login` and `flagsmith init`.
3. Copy the metric JSON, create the metric (`flagsmith api
   api/v1/environments/<environment key>/experiment-metrics/`), note its ID.
4. Copy the experiment JSON (fill in the feature/metric IDs from the previous
   steps' output), create the experiment — **do not start it yet**.
5. Add the generated SDK code to your app, ship it, then start the experiment.
6. Run the generated simulator (or send real traffic), then paste the
   experiment ID into the Live results panel.

## Architecture

Static files, no build step, no backend:

```
index.html   — the whole UI
app.js       — builder, generators, results fetch, dogfooding
styles.css   — dark theme, mobile-first
```

Deployed on GitHub Pages. The Management API is **never** called from the
browser (no secret key in client code) — the tool emits commands and JSON for
you to run in your own terminal instead. The only live calls the page makes
are the read-only Flagsmith SDK (flags) and the results/warehouse endpoints
with the public client-side environment key.

## Limitations (honest)

- This page cannot create flags, metrics or experiments by itself — that needs
  your terminal and your Flagsmith login.
- Experiment results need a warehouse-connected environment and real or
  simulated traffic; without a warehouse, events are rejected and no results
  can be computed.
- The experiment JSON needs the feature/metric IDs from the previous steps —
  they are marked as placeholders in the generated body.
- SDK code for Python/Node.js follows the same method names as the documented
  JavaScript flow; check the per-language tab on the
  [Run an experiment](https://docs.flagsmith.com/experimentation/run-an-experiment)
  docs page for exact signatures in your version.

## Credits

- Built on the [official Flagsmith setup prompt for coding agents](https://docs.flagsmith.com/experimentation/set-up-with-a-coding-agent)
  and the [Run an experiment](https://docs.flagsmith.com/experimentation/run-an-experiment) docs.
- Flagsmith is open source (BSD-3-Clause) by Bullet Train Ltd.
- Hackathon: [Toggle Wars — Flagsmith Experimentation Hackathon](https://www.wemakedevs.org/hackathons/flagsmith) (WeMakeDevs × Flagsmith).

## License

MIT.
