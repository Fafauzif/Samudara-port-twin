# Samudra Nusantara V2 — Port Intelligence Workbench

**IOE 2027 · fictional container terminal · living, local analytical digital twin**

V2 upgrades the original project with individual synthetic truck journeys, import/export custody, connected terminal roads, visible queues, equipment choreography, and an operations-speed replay. The existing professional Port / Issues / Experiments / Evidence workbench remains. No backend, database, analytics beacon, account, runtime API or credentials.

## Upgrade your V1 repository

1. Extract this ZIP into the **same repository root** used for V1. Replace overlapping files when prompted. Retain your existing Git metadata and Vercel project.
2. Commit the changed files. Vercel can automatically build the same Vite project.
3. Use the included vercel.json: framework Vite, install npm ci, build npm run build, output dist. Node 22.18+ (22.x or 24.x) is supported.

V2 is a complete source tree, not just a patch. The ZIP also contains the tested static build. No deployment has been performed. The raw case attachment, node_modules, development credentials and workspace metadata are excluded.

## Local run

```sh
npm ci
npm run dev
# http://127.0.0.1:5173
npm test
npm run test:source
npm run test:independent
npm run build
npm run preview
```

Serve the built dist directory using an HTTP static server; file:// is unsupported (module workers).

## Five-minute V2 walkthrough

1. Open **Port**. The default bookmark selects a computed active cut. The main scene is a realistic but fictional architectural miniature.
2. Select an external truck. Its inspector shows direction, linked vessel and cargo, current stage, queue position, actual lane where assigned, and time-stamped journey checkpoints. Click **Watch journey from arrival** to jump to its entry and start slow operational replay. You can also follow a selected actor using the scene controls. The clock, selection, and data are separate from the camera.
3. Use **Operations · 30 min**, 1×–60× playback, one-minute nudges, or event stepping to inspect vehicle movements. Use Month and higher speeds for long-horizon analysis. Event steps while a truck is selected traverse its actual compact stage trace; elsewhere they use the terminal ledger.
4. Inspect the gate lanes, road queues, yard block and internal tractors. Switch to interactive 2D; both views share the same underlying replay state.
5. Use scenario bookmarks to observe an import pickup, export drop-off, waiting vessel and congested queues. In Experiments adjust assumptions, run paired branches and compare their computed outcomes. Issues and Evidence retain the original case provenance and owner-specific impact boundaries.
6. Save or export versioned local scenario JSON, and reimport it. V1 saved scenario **inputs** are migrated into V2; old truck-group selections and output metrics are not considered V2 records. Old branch comparisons are not silently treated as matched V2 results.

## What this is — and isn't

The terminal and individual movements are **synthetic, case-constrained model outcomes, not a reconstruction of historical GPS, equipment telemetry or container manifests**. Case-specific observed KPIs remain unchanged. Case facts (five berth lengths, nominal depths, nominal equipment and slots) are kept separate from assumed geometry, road times, vehicle mix and service processes. The model is a research/diagnosis tool, not a navigational or operational instruction system, calibrated prediction, injury model or investment optimiser.

Visual level-of-detail preserves model counts and discloses any display cap. Road placement, cranes and equipment choreography are schematic model-linked representations. The data register exposes assumptions and source scope. See docs/MODEL.md, docs/V2_QA.md, and the graphics documentation for specific assumptions and verified limitations.

## Repository map

- src/model.ts: deterministic event engine and replay projection.
- src/portGeometry.ts, src/portMotion.ts: terminal layout and motion projection.
- src/PortScene.tsx: 3D and interactive 2D.
- src/App.tsx, src/persistence.ts: replay, inspection, local storage and migration.
- src/Experiments.tsx, src/EvidenceViews.tsx, src/evidence.ts: scenario comparison and case provenance.
- data/: case and peer fixtures; not live feeds.
- docs/: model, architecture, graphics, evidence and QA.

V1's original QA evidence documents the previous version and must not be mistaken for V2 verification. Refer to the V2 QA report for the latest tests.
