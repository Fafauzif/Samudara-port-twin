# Application architecture and implementation notes

## Runtime flow

```mermaid
flowchart TD
  A[Versioned scenario draft] --> B[Validated worker request]
  B --> C[Deterministic event engine]
  C --> D[Immutable ledger and trajectories]
  D --> E[Time indexed snapshot]
  E --> F[3D and 2D presentation]
  E --> G[Inspector and event trace]
  D --> H[Calendar and cohort metrics]
  H --> I[Experiments and comparisons]
  J[Case source register] --> G
  J --> I
  J --> K[Issues and Evidence]
```

React 19, Three.js 0.180, Zustand 5, TypeScript 5.9 and Vite 7; exact resolved dependencies in package-lock. State inside React owns the draft and completed run. Zustand owns the clock and selected entity. A dedicated module worker posts an immutable completed run and metadata; a monotonically increasing request ID rejects stale completion. Cancel terminates the worker and preserves last result. Worker failure displays a retry action; the saved scenario and case observations are not lost. The separate sensitivity worker runs a bounded comparison without mutating the active run. No backend or external assets.

The view uses hash navigation for compatible static refresh and subpaths. Simulation time and entity selection are independent of orbit/pan/zoom. Data selection never reads telemetry from a canvas or draws dependent counts; the shared projection computes all analytical state. Clock controls use integer seconds from the selected month in WIB. Closing or rotating a panel does not alter run data.

## Persisted state

Scenario JSON schema 1 includes name, notes, normalized configuration, time, selected entity, timezone, case/model revision and exported date. Import requires complete known fields, supported revisions, valid numeric ranges and berth identifiers; 250 KB bound. A preview must be applied before it replaces current draft. The last saved scenario is read locally on reload. Branch storage is bounded to three computed summary records and avoids the full event ledger. Evidence and comparison exports are distinct from replay settings. Local storage errors are handled by keeping state in memory and offering explicit export. No secret or real customer data is required. The app uses browser-managed downloads, no upload endpoint.

## Deliberate boundaries

- Fixed 2025 month reference, empty start plus bounded 14-day continuation. Month calendar metrics and arrival-cohort outcomes have different denominators.
- Representative synthetic grouped imports; aggregate non-import quay load. Six schematic blocks, no individual ship manifests or historical visit identities.
- Ready-compatible dispatch and strict ordering; assumed closure window affects start of transit, not navigational clearance.
- Reach stackers, maintenance calendar, workforce safety, digital adoption, hinterland, and market diversion are case context where direct telemetry is unavailable; no inferred failure, accident or customer-switch probabilities.
- Energy and financial exposure are explicit, scoped arithmetic, not investment analysis. Avoid mixing carrier/truck user costs with operator profit or revenue.
- Three rendering is optional; semantic 2D, inspector and analytical pages remain available without WebGL. Resource/geographic rendering is schematic.
- Real physical midrange phone GPU/iOS hardware was not available in this build environment. See QA for browser software-rendering and viewport evidence.

## Build and release

The lockfile is generated with npm. Vercel configuration selects the Vite static builder, source-relative asset paths and dist output. The package contains authored code, scoped fixtures, docs and tested build only; excludes node_modules, IDE metadata, raw user attachment and credentials. Do not make a public release without reviewing competition data-sharing rules.
