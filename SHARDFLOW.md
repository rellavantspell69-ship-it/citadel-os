# ShardFlow integration

The source is the adaptive-sharding-simulator repository named in the brief. Citadel adapts its TypeScript simulation, routing and workload generator under shardflow/. The upstream browser canvas generated decorative random traffic. Its benchmark summed cumulative drops repeatedly, compared independently random workloads, and estimated the static chart. The Python benchmark remains a separate upstream reference. Citadel uses the TypeScript engine for both interactive runs and comparisons.

FastAPI validates each experimental configuration and invokes a bounded local Node worker. The worker cannot access Citadel’s ledger, wallet connection, or Hardhat. Research frames are held in memory separately. Replay, pause and speed control playback of authoritative recorded frames. Runs expire on backend restart or eviction.

## API

All routes are rooted at /api/sessions/{session_id}/research.

- POST /runs accepts the architecture and workload configuration and returns id and ticks.
- WebSocket /runs/{id}/stream accepts {"tick": 0} and returns the authoritative frame, including sequenced tick data and events with simulation identifiers.
- POST /benchmarks?experiment=configured returns measured results for programmatic export.
- WebSocket /benchmarks/stream accepts {"config": {...}, "experiment": "configured"} and streams started and completed events. Completion carries the measured rows and per-tick TPS curves.

## Measurement

The non-sharded baseline runs a single execution shard. Static uses DJB2 assignment. Adaptive uses the original smoothed-load threshold, routing disparity and state migration heuristic. The default routing predictor reads smoothed load and trains no model.

Each comparison group has an identical synthetic address trace and fixed total processing capacity, divided across shards. The trace hash is exported. Throughput counts confirmations per modeled second. The drop ratio uses unique discards divided by arrivals. The cross-shard ratio uses cross-shard confirmations divided by all confirmations. Latency uses confirmed samples and nearest-rank percentiles. Fairness uses smoothed shard utilization. Migration overhead sums completed modeled lock durations. Waiting transactions re-enter routing after unlock.

Cross-shard latency is a modeled penalty. Validator geometry illustrates clusters. This lab does not implement atomic commit, stateless verification, or production security guarantees.

Run npm run local for normal development. The separate 4173 preview preserves the previously running Citadel session. Browser checks use the isolated research routes. Run npm test and pytest backend/tests with backend on PYTHONPATH to rerun the automated suites.

## Multi-seed comparisons and experiment links

Benchmarks accept one to five consecutive seeds starting from the configured seed, wrapping at the unsigned 32-bit boundary. Each seed is paired across architectures by its trace hash. The terminal shows mean, minimum and maximum throughput by group, plus mean drop rate and fairness. Exports retain individual runs and seed values.

Copy experiment link captures the configuration of the prepared run and the currently displayed tick. A versioned URL fragment contains only synthetic settings. Opening it starts a fresh server-side simulation and seeks to the recorded tick. The URL carries no session identifier and can be opened by anyone with access to the same Citadel instance.
