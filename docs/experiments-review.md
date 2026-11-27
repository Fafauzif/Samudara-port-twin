# Scenario lab review

## Reproduction

`node --experimental-strip-types --test tests/experiment-analytics.test.mjs`

`python tests/experiments-browser.qa.py` (Python Playwright and local Chromium; set `CHROMIUM_BIN` when needed). The test launches a temporary loopback-only Vite server at 4187 and shuts it down.

## Corrections made from review

- **Calculation and data**: reproduced case monthly totals of 913 calls and 2,021,846 TEU; independently summed completed vessel wait and weighted truck queue clocks. Explicitly separated month-window stock/occupancy from month-arrival cohorts completed in the bounded continuation. Added an exact fixture for mixed-direction gate/yard delay and a stronger extreme-stress fixture where faster gate checks actually worsen the overall completed-visit turn time.
- **Analyst workflow**: moved Run into the first viewport and added section-jump buttons; introduced an explicit matched branch badge and selected-minus-branch deltas rather than treating an arbitrary branch as paired with the reference. Added lot search and paginated full traces after initially rendering large entity lists.
- **Robustness and accessibility**: direct numeric range validation retains prior valid value; corrected negative-zero currency output; tested keyboard adjustment and phone touch presets; tested cancelable sensitivity without publishing incomplete result ranges. Branch persistence is bounded and validates data/model versions and scenario hash.
- **Release interpretation**: exports distinguish scenario, branch and reference versions and scopes, complete versus open cohorts, rates and owner-specific exposure. Textual CSV formula prefixes are escaped; numeric deltas are not altered. Money never becomes terminal revenue or annualized.

## Recorded checks

Desktop Chromium 158.0.8127.0 (software WebGL, browser-emulated phone; no physical mobile device). The browser test passed five viewport checks, real worker runs, branch capture, matched delta export, completed sensitivity, linked quay/yard/truck lot trace, invalid numeric range, sensitivity cancellation, and four mobile touch/keyboard controls checks. Reload/reimport and renderer behavior are covered separately by the root QA.

The strong migration fixture is intentionally not a plausible calibration: four synthetic calls / 20,000 TEU, one RTG, concentrated arrivals, no modeled release delay. On seed 2027, changing only gate duration factor 1 → 0.5 changed inbound wait **78.142 → 20.890 minutes**, yard wait **990.009 → 1,081.421 minutes**, and end-to-end turn **1,148.352 → 1,157.655 minutes**. Delta gate −57.252, yard +91.412, total +9.303 minutes. Realized completion cohorts should always be inspected. These are simulated mechanism effects, not predictions.

Raw evidence: `docs/qa-experiments-browser.json` and `docs/screenshots/experiments-*.png`. Pure owner-exposure and CSV tests: three passing test cases. No real-device performance claim or actual cost conclusion is supported.
