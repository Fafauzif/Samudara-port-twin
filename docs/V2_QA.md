# Samudra Nusantara V2 — independent verification

**Scope:** User-confirmed V2 is a synthetic, operationally linked fictional terminal, not a reconstruction of historical GPS/cargo telemetry. Retain all case observations and evidence; upgrade both model and graphics, imports and exports, physical queues, selected truck journey, desktop-first and mobile fallback.

## Before / after review process

1. Baseline V1: 4,356 truck-group records representing 51,787 visit attempts; 57,441 compact audit ledger records. V1 plotted representative actors by broad process zones. Case values and V1 QA are retained separately, not overwritten.
2. First integrated V2 engine (before repairs): independent checks exposed export pre-staging circular deadlock. Only 11 of 95 modeled vessel calls could berth, yard reached 13,498/13,500 TEU, 40,597 external trucks remained open at tail, 18,026 TEU processed. Individual truck and lane identity, no double custody, and small fixture motion checks passed; this default was **not accepted**.
3. Revised V2 engine introduced explicit separate import/export stock envelopes and urgent delivery policy to break circular hold. A subsequent intermediate run completed 99,300 arrived individual truck visits by bounded tail with 99,990/103,561 planned export TEU transferred, 6,996 planned TEU still unprocessed. The modeled calendar throughput remained different from the observed case, as V2 applies more detailed service assumptions. 4. Rolling export appointment release on confirmed vessel reservation + rolling work-batch look-ahead corrected speculative stock congestion: no invented loading, no stock left or cargo remaining at bounded tail. Final independent model and browser checks are recorded below.

## Repeatable verification

- `npm run test`: project regression tests (updated for model version 2).
- `npm run test:source`: independent source-data appendix checks.
- `node --experimental-strip-types tests/v2-independent.qa.mjs`: independent individual visit, lane, custody, queue, resource, motion, determinism and stress tests. Writes `docs/v2-model-independent.json`.
- `python tests/v2-browser.qa.py --url http://127.0.0.1:4177/`: actual browser checks against compiled static `dist/`, including exact per-truck 2D positions compared to the independent model projection at two distinct times; click/follow, queues, import/export paths, 1× and operations window, context loss, comparisons, V1 migration, mobile and network behavior. Requires a locally installed Chromium and Python Playwright.
- Browser version and measured times in machine-readable reports. The software-rendered Chromium environment is not evidence of discrete GPU or physical phone/Safari performance.

## Final verification

### Independent model and motion: 22/22 tests passed

The final frozen engine version 2.0.0 ran 8.085 seconds in the local Node environment.

| Reconciliation | Final reference model |
|---|---:|
| Observed September input workload / planned calls | 207,085 TEU / 95 |
| Calendar processed TEU / calls berthed | 191,560 / 90 |
| Bounded tail handled TEU | 207,085 |
| Unique individual external trucks | 103,583 |
| Import / export individuals | 51,787 / 51,796 |
| Logged complete truck state transitions | 1,411,534 |
| Independent audited gate lease intervals, no same-lane overlap | 245,965 |
| Audit ledger records (batch events and representative real individual events) | 62,839 |
| End-tail import yard stock, export yard stock, unprocessed cargo | 0, 0, 0 |
| Completed modeled arrival-to-berth mean | 16.148 h |
| Completed modeled arrival-to-exit truck mean | 282.797 min |
| Completed modeled mean road travel | 12.385 min |

The monthly observed reference (17.4 h vessel wait and 79 min truck turn) remains separate. The V2 modeled truck population includes both pickup and delivery, unlike the V1 aggregate pickup trace; the V2 default is not calibrated to observed operational timing. Its queues are simulation outputs. Results reflect shared finite gate / road / yard resources, assumed travel and appointment timing, and the model's chosen service constraints.

Verified: exact single-truck cargo ownership and load-state changes, both directions, no duplicate pickup/delivery, per-truck timeline monotonicity, lane capacity, independent wait/road-time arithmetic, 101 snapshots with resource bounds and true actor totals, 60 queue cuts with unique within-queue rank/slot and explicit overflow, 100 internal equipment cuts with unique actual lease IDs, deterministic route replay, 51 adjacent-second direct timed-stage handoff cuts (max center displacement 1.511 scene units), reproducibility and counterfactual, zero lane/RTG/demand, duplicate attempts. The default highest sampled active count is 1,506; the highest sampled queue is 1,433 actual waiting visits, of which 526 fit schematic onscreen slot geometry. Overflow is counted, not substituted with phantom actors. The largest direct movement displacement was about 15.11m in one simulated second; this measures continuity at sampled direct-stage handoffs only, not microscopic collision or GPS accuracy.

Detailed evidence: `docs/v2-model-independent.json`.

### Final production browser

Final frozen production distribution tested in Chromium 158.0.8127.0 (SwiftShader software WebGL), desktop 1440×900 and emulated touch phone 390×844. Actual loaded release assets: `index--JtdUtfM.js`, `index-BHJfhgGU.css`, `worker-BUoyZIGu.js`. No uncaught page exceptions and no unexpected outbound requests. The deliberately disabled-WebGL startup test generates the expected handled Three.js context-creation console message.

- Primary execution: **16/19** checks passed on first run. Three first-run harness issues (tiny Whole-view SVG actor was unfocused; compound watch test selected the wrong detail tab and had unrealistic action-latency bounds; V1 migration fixture supplied a deliberately invalid fingerprint) were corrected and independently retested.
- Focused execution against identical frozen assets: **3/3** passed. Together, all **19 distinct functional browser checks** have passing direct evidence. The first-run failures are retained rather than silently overwritten.

| Browser verification | Evidence/result |
|---|---|
| Actual desktop worker/WebGL initial load | 14.898 s cold; 761 active external trucks at initial cut, 456 drawn, exact undisplayed queue overflow |
| Ordered physical queue at computed congestion cut | 1,433 actual waiters: 1,099 exit queue (192 visible, 907 overflow) + 334 staging queue (all visible); 526 rendered waiting trucks in 2D |
| Import road interval | T001-001-I01 moved from (41.200, 80.975) to (23.018, 20.950) scene units; reseek reproduced the first point exactly |
| Export road interval | T001-001-E01 moved from (41.200, 80.789) to (32.836, 20.950); reseek reproduced the first point exactly |
| Physical actor click + follow | Focused 2D click selected previously unselected T001-001-I01; 3D camera followed same ID at later modeled time |
| Actual close-up / expanded view | Both changed rendered camera/view; selected truck and live frame remain traceable |
| Linked import / export inspector | Both traces include gate, timed road, yard and vessel/cargo batch context; actual selected truck events reconstructed |
| Replay | Play advances and Pause freezes; software-rendered sample ~21.26 rAF Hz during active 60× replay (not hardware FPS) |
| 30-minute operations scale / real slow clock | Exact 1,800 s range; 1× advanced 2 modeled seconds during 2.75 s wall-clock interacting; +1 min exactly 60 s; Watch started at actual truck arrival +2 s and followed same ID |
| Gate close-up | Real modeled gate occupancy and physical queue scene, actual individual positions |
| WebGL context loss | Existing timestamp and selected entity preserved in interactive 2D |
| Matched experiment | Browser export matched independently computed 16.148169590643274 h reference; concentrated calls 14.963859649122801 h; unknown operator revenue remains null |
| V1 retained features | Existing evidence reconciliation and navigation passed |
| V1 persisted file migration | Valid legacy scenario fingerprint accepted, normalized inputs unchanged, recomputed model 2.0.0 and retired grouped actor ID |
| Phone test | 390×844 emulated touch layout no horizontal overflow, exact individual selection and inspector; cold load 11.532 s |
| WebGL disabled at startup | Interactive 2D maintained; no horizontal overflow |
| Runtime network & exceptions | No external requests, no uncaught application page errors |

Raw results: `docs/v2-browser-qa.json` (primary, deliberately retains original three failures) and `docs/v2-browser-focused-qa.json` (all three targeted retests pass). Reproduction scripts: `tests/v2-browser.qa.py` and `tests/v2-browser-focused.qa.py`. Evidence screenshots are under `docs/screenshots/v2-*.png`; in particular `v2-desktop.png`, `v2-queue-congestion.png`, `v2-ground-level-truck.png`, `v2-vehicle-follow.png`, `v2-import-journey.png`, `v2-export-journey.png`, `v2-operations-window.png`, `v2-mobile-inspector.png`.

## Deployment and limitations

Candidate V1+V2 extraction/overwrite byte verification and clean overlay `npm ci --offline` + Vercel-configured production build were completed by the integration agent. The root layout and original Vercel build contract are preserved; `tests/v2-zip.qa.py` supports repeatable archive/overlay verification.

- **Synthetic model, not surveyed digital replica:** observed case metrics are preserved; timing, appointment, route, equipment and cargo identity are explicit synthetic assumptions. Detailed ship/yard asset displays are schematic. Cargo stack glyphs remain representative, rather than one glyph per physical container in the month.
- Timed movement is continuous in modeled road intervals and sampled direct-stage handoffs. Physical waiting rank changes are discrete simulation events; no universal collision-free microscopic traffic-physics or navigational claim. Full queue counts remain accurate even when schematic slot geometry overflows or the drawable actor cap is reached.
- True individual external truck records and modeled head-truck/RTG leases drive the UI. The compact audit ledger deliberately contains representative actual events, not every individual state transition; individual journey traces reconstruct exact actor steps. A 180,000 planned-visit cap returns a clear error (no truncated counts).
- A complete V2 monthly replay is materially heavier than V1: desktop initial ~14.9s software-browser cold load and ~21.26 software rAF/s in one recorded active replay sample. Use mobile Lite/2D or smaller experiment inputs where appropriate. Physical mobile hardware, Safari, discrete GPU FPS and comprehensive accessibility audit were not verified.
- 2D Whole overview is intentionally distant; select an actor and Focus in scene (or use follow/presets) before clicking very small vehicles. Scene expansion can reframe the camera; Close-up remains selectable.
- Calendar default throughput and turn time are not calibrated to historical 2025 observations. The simulated truck turn is higher than the case value under detailed two-direction demand and shared resource constraints. Do not present this as actual measured queue length or measured vehicle duration.



### Final integrated regression and replacement archive

After the final model freeze, the complete project regression command passed **47/47** tests (19.61 seconds in the development environment). The earlier aggregate test's only failure was the analytics test's independent summation treating external metering time as road motion; its calculation was corrected to separate the recorded movementStartAt boundary, and the entire suite reran cleanly. Runtime source and the production browser-tested assets were unchanged.

The clean V1-plus-V2 replacement overlay was independently extracted at repository root and installed with npm ci --offline, then rebuilt: the build passed and produced the same final asset hashes as tested in the browser. See docs/v2-overlay-build.txt and docs/v2-zip-overlay.json (the checksum identifies that tested candidate archive; the final ZIP adds the final QA evidence and corrected test). The final archive itself was revalidated for path safety, required root files, no Git metadata/node_modules, unique entries and ZIP CRC integrity.
