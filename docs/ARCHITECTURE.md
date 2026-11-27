# V2 application architecture

## Single source of truth

The fictional port's physical operating sequence is computed by the deterministic local simulation. Rendering never determines berth assignment, cargo conservation, queue metrics, gate availability, equipment lease or service completion.

- Scenario inputs are validated before a dedicated worker computes a run.
- The model records each external truck's unique visit identity, linked cargo unit, direction and compact time-stamped stage sequence, including explicit road travel. The audit ledger retains vessel/batch and representative real visit events; individual traces are reconstructed from the individual step records, not invented.
- Given an integer WIB replay second, the model projects active actors, queues, occupancy and actual resource leases. Shared pure spatial functions map these states to architectural coordinates, road segments, service positions and ordered queue slots. Geometry and 2D/3D views share an identifier scheme and layout.
- The visual layer renders real modeled actor identities, with a bounded exact visual subset if hardware/physical display capacity requires it. Its interpolation and camera don't mutate the operating model.
- Both full-month and 30-minute operations replay use the same clock, snapshots and inputs. The 1× control accumulates fractional elapsed wall time until an integer model second advances. Seeking pauses; hidden tabs pause playback.
- V2 retains the original four-page analytical workbench, case evidence register, scenario comparisons, local-only exports and source-linked issues.
- To avoid retaining two large monthly traces in memory, the baseline reference is reduced to its scenario/metric/lineage summary; selected runs retain full operational records. Comparisons and exports use the baseline summary; the selected run supports detailed inspection.

## Data contract

The case has no historical individual truck, GPS, container-identity, road geometry, crane telemetry or mapped terminal layout. V2 accordingly labels all modeled traffic, cargo identities, synthetic routes, service stages, and equipment choreography as assumptions or simulated records. Case source values are unchanged. Visual quality never implies measured historical traffic, certified navigation, real terminal layout or causal impact. See model and evidence documentation.

## Compatibility and deployment

Project structure, static Vite output, relative asset paths, hash navigation and Vercel configuration are unchanged. V2 source files can replace their V1 counterparts in the repository root. The app does not upload scenario data. Model execution and replay operate in the browser.

Schema-1 scenario files from the original V1, with the same case-data revision, are accepted as input settings and recomputed by V2. V1 grouped-truck selections are cleared by migration; no V1 outcomes are silently reused. Local current-scenario saves use a separate V2 storage key while reading a compatible old input record on first upgrade. Old comparison records remain stored separately and are excluded from matched V2 outcomes.

A worker generation token rejects stale run results. Cancellation terminates pending computation and retains the last completed run. Storage quota failures and invalid import inputs are handled without discarding the last result.

## Verification

See docs/V2_QA.md for actual current results and coverage. docs/QA.md is the prior V1 audit, retained as historical baseline and not a V2 certification.
