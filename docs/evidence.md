# Evidence and diagnosis contracts

The fictional IOE case is the operational authority. The runtime imports structured fields and does not include the full competition packet or raw peer daily CSV. Appendix-level extraction checks are independently exercised in the source appendix QA test.

## Record model

Each field carries source ID, stable field ID, kind, period, geography, exhibit page, scope, unit, method, dependencies, note, and source URL. `src/evidence.ts` contains the 626 original base records plus V2 transport and custody assumptions, plus a separate generated layer for every input and output of the selected computed run. Case observations are not overridden by scenario values. The Evidence room distinguishes the current editable draft from the last computed run. The generated run register uses the actual model hash, seed and version, and its JSON file exports those inputs. CSV values neutralize formula prefixes in text; numerical signs remain intact.

The data extraction covers twelve monthly observations; berth geometry and service designations; 2020–25 vessel/cargo flows; 2021–25 financial table and component breakdowns; process owners; all equipment; digital capability; all seven workforce rows; five-year incident series and complete twelve-item hazard register; energy breakdown, emissions boundary, shore-power potential, waste and solar; hinterland flows, modal shares, land, and capital reference costs. Context fields are not predictions or historical event traces.

## V2 operational reconstruction

V2 extends the synthetic month model from represented pickup groups to individual import and export truck visit identities. Case observations remain unchanged; an added transport assumption and a custody assumption document the synthetic road geometry, timed routes, distributions and cargo unit allocation. The case contains no surveyed site geometry, GPS tracks, real individual container records or observed queue timestamp series.

Import pickup and export delivery arrival cohorts are tracked separately. A successful import visit arrives empty and leaves loaded after cargo pickup; a successful export visit arrives loaded and leaves empty after delivery. The attempt-ratio control governs both directions. Exports use assumed rolling appointments tied to confirmed berth grant and a five-work-batch look-ahead. Assumed yard envelopes are 70% import / 30% export; non-current exports use up to 22% of total block capacity to reserve space for current work (subject to integer allocations). Neither policy is a case observation. Missing export deliveries can block vessel loading rather than being imputed, and duplicate attempts do not count the same cargo twice. Throughput uses vessel import-discharge and export-load accounting boundaries; yard handling and road movement are not additional TEU throughput. Queue wait, moving time and service time are distinct accounting intervals.

The Scenario Lab surfaces per-direction arrivals, successful exits, open visits and other closed visits; entrance, yard and exit queue peaks; and mean modeled road travel. Totals and scope accompany exports, with `Simulated` records generated from the selected result only. Simulated peaks at different stages need not occur together. Model V1 branch results are archived under their existing local storage key and excluded from all V2 matched comparisons; recalculate their scenario inputs to generate a valid V2 branch. The comparison JSON uses version `snp-comparison/2` and retains each branch's own assumptions. Compact ledger records and stored per-visit steps both support the trace view, including individually recorded transition timestamps.

## Key reconciliations

- Monthly calls = 913 and TEU = 2,021,846. The annual-flow and shore-power grouping use 917, so those exhibit denominators remain separate.
- Consolidated revenue adopted Rp2,890.9bn; component sum Rp2,890.8bn; printed component total Rp2,809.9bn is retained.
- H1/H2 call-weighted waiting = 7.1337469/12.9315686 h, implied ATB→ATD proxy = 32.5655087/32.6429412 h. September derived proxy 32 h; approximate BOR cross-check 95 × 32 / (5 × 720) = 84.4444%, versus printed 85.4%.
- YOR is printed/derived via import stock proxy, not telemetry. The model has separate stock ledger projections.
- The case's incremental planning allowance is 5 MVA, not arithmetic substation headroom.
- No causal share is inferred from daily CEISA exchange, yard Wi-Fi, OCR, printed documents, readiness, uptime or registered risks.

## Issue ordering

The default is raw diagnostic facets 0–4 (authored and explicitly not official risk scores). Investigate first sorts by severity, evidence then lower operator control; Operational attention sorts by urgency, severity and evidence. Ties sort by stable issue ID. The optional composite uses 25 × Σ(rating × weight)/Σweights. All-zero weights give unavailable, not zero. The user can change weights, compare alternate ordering, filter and pin locally. This supports research attention and not investment or policy ranking. Each issue includes observations, competing hypotheses, gaps, responsible owners and a relevant map focus.

## Financial and carbon boundaries

Carrier delay cost = explicit scenario-minus-reference vessel-hours × entered carrier time cost. Truck costs use distinct entered truck-hours and an explicit rate. Signed deltas are retained. Missing rate = not estimated. Operator revenue requires an independently entered billable TEU difference and net realized tariff. Marginal contribution uses a separately entered rate; never add contribution and revenue. No annualization, project forecast, lost-volume inference or investment optimization. Storage revenue is observed, chargeability effect unknown.

Shore-power reference: auxiliary emissions factor 0.215 × 3.2 = 0.688 kg CO₂e/kWh. Net energy-source change before losses = delivered MWh × (grid factor − 0.688) tCO₂e. At 18,823.755 MWh and 0.87 grid factor = +3,425.92341 tCO₂e; local combustion change and grid emissions are separately displayed. Annual technical potential does not establish energy delivered or simultaneous MVA. Solar displacement = min(12,161,800 kWh × entered coincidence fraction, 18,475,232 kWh), not actual purchase reduction. Safety unit arithmetic 8 × Rp145m = Rp1.16bn is illustrative direct-cost exposure, not measured loss or avoidable savings. No injury outcome is simulated.

## Verification

`node --experimental-strip-types --test tests/evidence-qa.test.mjs tests/run-evidence.test.mjs` checks provenance, conflicting figures, carbon/financial units, missing, zero and signed values, priority scoring, complete run metadata and dependency links, and spreadsheet formula-prefix safety.

In V1, `APP_URL=http://127.0.0.1:4176 CHROMIUM_BIN=/tmp/chromium python tests/evidence-ui.qa.py` ran in local headless Chromium at 1440×900 and touch-emulated 360×800 (WebGL intentionally disabled for focused view testing). Both passed issue filtering/pins, case risk names, reconciliation, hypothetical signed cost and equal-factor carbon, generated record drill-down, CSV download, absence of horizontal page overflow or uncaught page errors. See `docs/evidence-ui-qa.json` and screenshots.

Untested real device. No historical causal or claim of predictive adoption, incident risk, actual freight diversion, billable storage outcome, savings, or carbon credit. Case grant/access and dependency conditions never amount to navigation or operating authority.
