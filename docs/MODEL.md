# Samudra Nusantara V2 — operational simulation model

**Model version 2.0.0 · event.v2 · deterministic synthetic recreation**

This is an educational/case-analysis digital twin of a fictional terminal. It is not a surveyed layout, telematics feed, historical replay, calibrated traffic forecast, or navigational guide. The original IOE case values remain separate from synthetic parameters and results.

## V2 replacement model

V1 represented external pickups as groups and non-import quay throughput as aggregate modeled work. V2 uses individually identified 1- or 2-TEU synthetic cargo units and individual import or export truck visits. Model results differ: do not compare V1 and V2 output as if their operational definitions and assumptions were identical. The V2 reference run is still an assumption-based counterfactual, not a reconstruction of measured individual journeys.

### Time and deterministic identities

The integer time axis is seconds after 00:00 WIB on the first day of a selected 2025 month. Calendar metrics use a half-open interval `[0, windowSec)`. Simulations continue through a 14-day bounded tail; completed-arrival cohort means may include tail completions. Cargo/vessel identities are stable keyed by seed, planned vessel number, lot and unit; appointment times and realized subsets respond to scenario conditions. FNV-1a/keyed avalanche random draws preserve planned identities independent of event order. At the same timestamp, scheduled completions/readiness events drain before dispatch. Resource releases precede new acquisitions.

Each monthly TEU workload is distributed by class-specific seeded weights and largest remainder. Each vessel's allocated total is partitioned into batches of at most 96 TEU, nominal half import and half export. Each directional sub-batch is split into individual 2-TEU units with a possible 1-TEU residual. A single unit is linked to one modeled primary truck appointment; truckDemand is the assumed appointment attempt ratio for **both** directions. It defaults to one, below one deterministically omits some appointments, and above one can create redundant visits with independent service clocks.

### Vehicle journeys and queues

Each external truck stores its complete integer step trajectory with ID, direction, associated vessel/lot/unit, assigned block, lane/RTG resource and cargo-onboard status. Queue ranks are computed from actual current waiting-stage entry clocks, stable by ID on ties. Gates use FIFO staging/exit waiting queues; a current-vessel export or released import can bypass a held ineligible yard queue appointment, an explicit eligibility-based dispatch rather than a claim of physical single-lane FIFO.

1. External arrival: explicit 50–90s road travel, metered at 6s headway. Metering delay remains waiting time; moving order/progress begins only when road admission is granted.
2. External approach waiting when all 450 staging slots are occupied.
3. Staging entry/travel (30–65s) consumes a slot; then inbound gate waiting.
4. Individual inbound lane service, keyed around 5 min manual or 2.2 min OCR, under the case 10 entry lanes / 2 OCR assumption. A lane's lease persists until its outbound road merge clears.
5. Explicit gate-to-yard drive, 100 + 45 × block index seconds plus keyed variation. Road merge headway is assumed 6s across directional flow.
6. Yard wait, then finite individually leased RTG service: modeled import pickup around 4.8 min/unit or export delivery around 4.0 min/unit, varied by keyed random factor and scenario retrieval multiplier. RTG remains leased through any road merge delay before departure.
7. Yard-to-exit drive (95 + 45 × block index seconds plus variability), outbound gate queue.
8. Individual outbound lane service keyed around 3.5 minutes, up to 8 exit lanes. Departure road merge must clear before lane release.
9. Explicit 45–90s terminal departure leg, then closed visit. Redundant appointments close as rejected and cannot double-handle cargo.

Road durations, merges and geometry are synthetic. The model schedules shared directional merge headways, but it is not a vehicle microsimulator with individual speed, collision-avoidance physics, measured route lengths, lane-changing dynamics, or signal timing. Rendering uses recorded travel/queue/lease states and schematic routes; short bay maneuvers and queue advancement are display interpolation over model intervals. Queues exceeding physical illustration capacity are numerically explicit overflow, not fictional placement of extra vehicles inside a restricted lane.

### Import custody

A berthed vessel completes a directional import quay work batch. Import cargo is then unreceived, awaiting available yard capacity and finite shared RTG and terminal tractor leases. Internal transfer reserves the whole lot's yard quota before movement. On completion, the lot enters the assigned yard block, and individual import pickup appointments are scheduled roughly 34–62 h later with the assumed truck-arrival clustering input. A separately scheduled release delay affects eligible pickup. Each unit can reserve exactly one RTG pickup and leave storage exactly once. Duplicate appointments can wait for the original unit's state and then reject; they create no additional unit.

### Export custody

V2 no longer marks the export half processed when an import quay batch completes. A confirmed inbound berth grant releases the first five work batches' synthetic export truck appointments on a staggered clock; later batches use a rolling five-batch look-ahead as the vessel works. This explicit appointment-readiness assumption prevents future unassigned calls from filling all storage, a circular deadlock observed during development. It is not evidence of the port's historical bookings or export dwell.

The yard deposit creates actual stock linked to the assigned vessel and cargo unit. The vessel can only begin internal export dispatch after all required export units of its current batch are received; this removes those units from yard custody into internal transit, leasing actual equipment. Quay loading is scheduled only after the internal transfer completes. No export TEU is counted twice: deposits and transfers do not count as processed, only actual ship loading does. Unscheduled/unreceived/held cargo remains explicitly pending; low appointment demand is a severe stress condition in which missing export cargo can hold a vessel and later calls. The model intentionally does not assume an arbitrary sailing cargo cutoff or fabricate the missing deliveries.

### Shared resources and yard

- Case total yard capacity remains 13,500 TEU nominal (scaled by scenario). Six schematic blocks distribute capacity with deterministic integer residuals.
- An invented operational storage policy separates each block into 70% import and 30% export envelopes. Non-current export receipts may occupy up to 22% of block capacity; the additional 8% reserves working slots for current vessel batches. Both directions obey bounded stock/reservations. This policy is a labeled model assumption, not a measured port layout.
- Vessel internal transfers lease actual finite head truck and RTG IDs atomically. A transfer batch allocates units by round-robin among leased tractors. Its duration is `3 + max(ceil(units/heads)×3.2, ceil(units/RTGs)×1.6)` minutes, a proxy for load/travel/reception/return cycles. Snapshot tractor identities, linked cargo unit per cycle and direction come from those real leases. The aggregate lot accounting occurs at batch endpoints; individual internal container animation is a faithful illustration of a batch lease, not a separately simulated exact lift timestamp. External truck cargo custody and RTG leases, in contrast, are at individual service endpoints.
- Quay work duration uses .54 min/TEU times case crane-group factor and keyed variation; V2 computes each import discharge and export load separately. Quay transfer leases are considered before new external RTG service at dispatch to prevent resource monopoly; already leased RTGs cannot be revoked.
- Pilot/tug and berth eligibility are unchanged from V1: synthetic physical class dimensions, assumed clearance, case berth uses, compatible and oldest-ready dispatch, finite atomic pilot/tug allocation, channel restriction on transit start. Anchorage slots are allocated and held from arrival until berthing, not recalculated based on new waiting-order rank.
- Independent integrated utilization metrics sum actual resource lease intervals clipped to the month. The resource inspector reconstructs individual lane, RTG and tractor leases from the exact stored step timestamps. Idle/working flags reflect resource state, not decorative traffic.

### Accounting invariants

For completed simulation horizon:

```
dischargedImport = deliveredImport + importStock + (dischargedImport - receivedImport)
exportReceived = exportHandled + exportStock + exportInTransit
activeStock = importStock + exportStock
plannedTeu = dischargedImport + exportHandled + unprocessed
realizedArrivals = exited + rejected + open
```

Yard stock/reservations are bounded and nonnegative; lane, head-truck, RTG, pilot and tug leases cannot exceed scenario capacities; berth reservations cannot overlap. Truck counts are now individual, not represented weight groups. Calendar export pending = planned export workload minus export actually loaded by month end. Calendar imported delivery/export receipt quantities use actual completion clocks; calendar throughput includes only quay batches. Calendar queue maxima are sampled at the final state after dispatch drains each timestamp, not transient zero-duration states inside the scheduler.

### Bounded memory and audit

A full default run contains more than 100,000 individual truck records, approximately 1.4 million compact per-vehicle step records and about 63,000 audit ledger records. All modeled vehicle steps are retained, with selected trace and road reconstruction computed on demand. To avoid bloating the worker result with repeated strings, the audit ledger stores all vessel/cargo batch events and a real first visit per directional batch rather than a second duplicate string-heavy ledger for every truck. The selected truck trace is independently materialized from its own exact step records plus genuine shared batch/vessel context. No analytical count is estimated from this compact ledger.

Preflight counts the actual seeded planned appointment attempts; runs requiring more than 180,000 individual visits are explicitly refused. Secondary hard limits of 240,000 audit records and 5,000,000 operations prevent an unbounded browser job. No partial or truncated results are returned as valid. All default workload is simulated without sampling vehicles. Replay graphics can cap visible actors for performance while disclosing exact waiting counts. Stress scenarios can be computationally heavier; a physical-device benchmark is distinct from a software/browser-host measurement.

## Reference scenario behavior

V2 September reference, case 95 calls and 207,085 allocated TEU; seeded synthetic schedule 2027:

- 90 calls berthed and 86 calls completed within the month; approximately 191,560 TEU processed by month-end.
- All allocated TEU actually processed by the bounded tail, with 103,583 realized individual truck visits closed and no open visits by the tail.
- Modeled vessel waiting mean around 16.15 h; truck turn around 283 min, not the observed case 79 min. V2's added timed travel, two directions and finite exit service yield a synthetic exit bottleneck (exit lane utilization ~93.6%, peak queue about 1,186). Do not tune or reinterpret case data simply to make a prettier scene.
- Default bookmarks are generated from actual model cuts: incompatible vessel, linked import pickup, linked export delivery, import/export road motion, entry/yard/exit queue peaks, active terminal overview and calendar end. Their timestamps are not imposed or made-up.

These are reference fixture outputs, not a calibration promise. Scenario changes alter the event trajectory, equipment utilization, realized truck populations, queues, and month-vs-tail completion sets.

## Tests

The V2 model suite validates source authority, independent calendar throughput and accounting, one-unit import/export chronology and custody, full individual road clocks, keyed reproducibility, berth compatibility and exclusivity, exact actual queue peaks, impossible/zero-resource conditions, redundant appointments, individual resource leases, snapshot queue ranks and IDs, scenario sensitivity, a substantial stress scenario, and the visit-limit refusal. Run `node --experimental-strip-types --test tests/model.test.mjs`. The independent V2 QA suite and browser report are separately produced by the QA lane.
