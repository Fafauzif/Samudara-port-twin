# Samudra Nusantara — Port Intelligence Workbench

**IOE 2027 · fictional container terminal · local analytical digital twin**

A frontend-only, event-driven research workbench for exploring vessel/berth constraints, coupled quay/yard/truck processes, and the wider case evidence. No credentials, backend, database, tracking beacon or runtime API is required.

## Quick start

Requires Node.js **22.18+** (developed and tested with Node 24.22.3) and npm.

```sh
npm ci
npm run dev
# Open http://127.0.0.1:5173
npm test
npm run test:independent
npm run test:source
npm run build
npm run preview
```

The production output is `dist/`. Serve it through an HTTP static server; opening index.html directly as file:// is not supported because the simulation uses module workers. No live data is fetched. In Vercel select Vite, use the included `vercel.json` (install npm ci, build npm run build, output dist), and select Node 22.x or 24.x. Copy/extract the contents of this ZIP into your repository root, commit them, then connect the repository to Vercel. The ZIP contains source and a tested build; build from source for deployment. Nothing has been pushed or deployed on your behalf.

## Five-minute demo

1. Open **Port**. At the default computed active overview, the quay, yard and truck groups share the same replay cut. The case and run-specific results on the KPI cards are deliberately separate.
2. Select **Scenario bookmarks → Open berth, waiting ship**. The default scenario picks synthetic V005 at +39.04 h. Use **Inspector → Overview** to see active wait reasons and the compatibility matrix; click an incompatible open berth. **Focus in scene** deliberately moves the camera; selecting does not force camera movement.
3. Select **Follow a cargo pickup**, then **Event trace** to follow the import lot's actual modeled timestamps. Event rows jump the replay clock; use previous/next event or scrubber. To inspect spillover, check the bounded continuation.
4. In **Experiments**, change arrival clustering at the same seed, calls and workload, then Run. A paired comparison uses identical keyed call attributes. Capture a branch to add a third run. For a strong queue migration demonstration, use **Migration fixture · A**, run and capture the result; then **B**, run and compare the branch. The extreme fixture's gates improve but the downstream yard wait worsens.
5. Open **Issues** to filter concern families and switch severity/attention scoring. Review source evidence, owner, uncertainty and next measurement. **Evidence** contains source registry, discrepancies, observed/derived/scenario scopes and bounded calculators.
6. The top-right save/import/export actions store or transfer a versioned JSON scenario without an account. Use the downloaded scenario JSON to reproduce its inputs and replay position. Evidence and comparison exports are separate analytical records, not scenario-import files.

## What the results mean

The reference month is **September 2025** (95 calls, 207,085 TEU, 17.4 h observed ATA→ATB, 85.4% BOR, 79 min truck turn). Individual calls, box workload allocation, readiness, equipment and truck service times are synthetic. We do **not** force calibration to the historical averages. The model is an explanatory mechanism experiment rather than a forecast, operational-control system, navigational guide, procurement recommendation or ROI model. Truck groups approximate shared clocks; the import path is operationally coupled, while non-import movements are aggregate quay throughput. Read the modeled boundaries before interpreting comparisons.

## Project map

- `src/model.ts`: pure deterministic event engine + projections.
- `src/worker.ts`, `src/sensitivity.worker.ts`: local workers.
- `src/evidence.ts`: typed case source and issue register.
- `src/PortScene.tsx`, `src/portGeometry.ts`: shared-ID 3D and 2D.
- `src/App.tsx`, `src/persistence.ts`: timeline, inspector, navigation, versioned local storage and import/export.
- `src/Experiments.tsx`, `src/EvidenceViews.tsx`: analytic controls and evidence.
- `data/`: extracted fixture tables, including independent benchmark validation (not live operational feeds).
- `docs/`: [model](docs/MODEL.md), [graphics](docs/GRAPHICS.md), [architecture](docs/ARCHITECTURE.md), [QA](docs/QA.md), screenshots and reports.

## Privacy and data

Only browser-local state is persisted. Source files, scenario results and exports are not uploaded by the application. Links in the evidence register open original references only when the user chooses. The raw private build prompt and full case packet are excluded from the repository ZIP; the normalized case values and extracted fixtures necessary for the app/tests are included. Review competition sharing restrictions before making your GitHub repository or Vercel site public.
