# Changelog

## 2.0.0 — operational replay upgrade

- Moved from representative synchronized truck groups to separately scheduled external vehicle visits, with distinct import and export cargo custody.
- Added model-linked external approach, staging, yard and exit travel, real gate-lane assignments, ordered visible queues and individual trip inspection.
- Reconstructed the fictional terminal's schematic road, yard and gate layout, with individual 3D equipment and vehicle poses, container load states, and shared 2D map.
- Added camera follow, journey-start playback, 1×–3,600× speeds, 30-minute operational zoom, minute nudges and compact per-vehicle event stepping.
- Added directional cargo/visit metrics, explicit road travel and queue evidence, and retained case values separately.
- Retained Vite/React/Three.js/TypeScript, the existing four-page workbench, local-only data, source paths, and Vercel settings.
- Migrated compatible V1 scenario inputs into V2; previous grouped truck IDs and old output records are not treated as matched V2 records.
- Preserved V1 QA as a historical reference. See docs/V2_QA.md for this release's measured checks and limits.

No historical per-vehicle records or measured terminal geometry were added; all new individual transport data are synthetic model outputs.
