# CKBuilder

CKBuilder is my public documentation of learning and exploring CKB from the perspective of someone coming from Solana. The repo tracks the mental model shift, working notes, and hands-on exercises that help me understand how CKB works and what kinds of things are worth building on it.

The published documentation lives at [ckb.danielasaboro.com](https://ckb.danielasaboro.com/). That documentation is scheduled to receive weekly updates from `May 13, 2026` through `October 1, 2026`.

## What is in this repo

- `docs/` contains the source for the public documentation site.
- `week1/foundation/` contains early exercises used to explore core CKB concepts such as cells, transactions, capacity, and basic transfers.
- `week2/scripts/` contains exercises on lock scripts, type scripts, hash locks, error-code debugging, and a counter type script, with reference Rust contracts under `week2/scripts/contracts/`.
- `week3/tokens-composability/` contains exercises on xUDT, Spore, Omnilock, composability patterns, and cell-management heuristics.
- `week4/infrastructure/` contains exercises on RPC access, full-node operations, and light-client design.
- `week5/production/` contains exercises on RGB++ bindings, token DEX order cells, Spore marketplace flows, and mainnet deployment operations.
- `week6/protocol-design/` contains the capstone exercise: a cell-native milestone escrow / launchpad protocol with capacity planning, refunds, indexing, monitoring, and audit readiness.
- `week7/app-integration/` contains app-layer exercises around that protocol: transaction building, wallet signing previews, indexer query paths, and frontend read models.
- `week8/fiber-infrastructure/` contains the final learning-phase bridge into the Fiber Network infrastructure hackathon: a personal project brief, node health model, routing diagnostics, and build-readiness checklist for a Fiber dashboard/monitoring project.
- `week9/fiberops-source-truth/` contains the first hackathon-build exercises for source-backed FiberOps: source states, read-only collector boundaries, evidence-derived diagnostics, and demo truth checks.
- `week10/reef-build-contracts/` contains the Reef build-week exercises for Fiber objects, payment route diagnostics, CKB funding evidence, optional CCH coverage, and observation storage budgets.
- `week11/fiber-incident-replay/` contains the Reef incident-replay exercises: success/failure/recovery sequences, route autopsy, CKB funding and peer correlation, and recovery without false causality.
- `week12/fiber-settlement-boundary/` contains the CKB/Fiber settlement exercises: channel state machines, commitment and revocation posture, CKB settlement evidence, and watchtower/dispute source limits.
- `week13/force-close-tlc-reconciliation/` contains the force-close TLC reconciliation exercises: exact proof mapping, outcome ambiguity, correlated snapshots, tenant isolation, idempotent replay, and preimage retention.
- `week14/durable-recovery-storage/` contains durable recovery exercises for atomic writes, ordered migrations, identity-bound backup/restore, and idempotent restart planning.
- `week15/reestablishment-and-peer-resilience/` contains reconnect-ordering, attempt-scoped retry, gossip recovery, and bounded adversarial-peer exercises.
- `week16/hosted-lsp-synthesis/` contains the hosted-LSP synthesis: tenant isolation, typed remote signing, buffered offline delivery, and an exact mobile-to-CKB evidence trace.
- `week17/hosted-lsp-production-readiness/` turns the hosted prototype's open gaps into crash-journal, semantic signing-policy, failure-containment, and release-evidence exercises.
- `week18/exact-force-close-snapshot-recovery/` authenticates the exact published commitment snapshot, persists shutdown evidence, and prevents global preimages from resolving forwarded TLCs.
- `week19/ckb-release-integrity-rollout/` verifies CKB release artifacts, binds compatibility/checkpoints to a chain, and gates staged rollout and rollback on fresh evidence.
- `week20/fiber-multi-address-operations/` derives effective Fiber listener configuration, contains partial startup, preserves peer identity across transports, and audits public reachability.
- `week21/payment-intent-boundaries/` preserves local payment ownership, hash-algorithm meaning, routed custom records, and complete dual-funded UDT transactions across Fiber boundaries.

## Current learning path

Week 1 was about the mental model shift from Solana's account-based patterns to CKB's model of cells, state replacement, and script-based validation. The path then moves through scripts, assets, infrastructure, production, protocol design, application integration, and Fiber operations. Weeks 11–18 deepen settlement, recovery, resilience, hosted architecture, and historical commitment evidence. Weeks 19–21 apply the same exactness to CKB release rollout, Fiber’s network surface, and payment intent across internal boundaries.

The broader goal is not just to learn CKB terminology. It is to document the exploration clearly enough that I can use it to evaluate what I should build on CKB as the research progresses.

Start here:

1. Read the hosted docs: [From Solana to CKB](https://ckb.danielasaboro.com/week-1/from-solana-to-ckb).
2. Work through the local exercises in `week1/foundation/`.
3. Follow the weekly updates as the exploration expands beyond the initial foundation material.

## Running the Week 1 exercises

The Week 1 foundation package uses Node.js and the dependencies declared in `week1/foundation/package.json`.

```bash
cd week1/foundation
npm install
npm test
```

The exercise entry points currently included are:

- `01-cell-model-explorer.ts`
- `02-transaction-anatomy.ts`
- `03-capacity-calculator.ts`
- `04-first-ckb-transfer.ts`

## Running the Week 2 exercises

The Week 2 scripts package uses the same `--experimental-strip-types` Node setup.

```bash
cd week2/scripts
npm install
npm test
```

The exercise entry points are:

- `05-script-explorer.ts`
- `06-hash-lock-builder.ts`
- `07-error-code-decoder.ts`
- `08-counter-client.ts`

The reference Rust contracts for the hash lock (Lesson 8) and counter type script (Lesson 10) live under `week2/scripts/contracts/`. They are kept as source for reading; building them is optional and requires the RISC-V Rust toolchain.

## Running the Week 3 exercises

The Week 3 tokens-and-composability package uses the same `--experimental-strip-types` Node setup.

```bash
cd week3/tokens-composability
npm install
npm test
```

The exercise entry points are:

- `09-xudt-tokens.ts`
- `10-spore-nfts.ts`
- `11-omnilock-wallet.ts`
- `12-composability-patterns.ts`
- `13-cell-management.ts`

## Running the Week 4 exercises

The Week 4 infrastructure package uses the same `--experimental-strip-types` Node setup. The exercises run with no funded state and degrade gracefully when offline.

```bash
cd week4/infrastructure
npm install
npm test
```

The exercise entry points are:

- `14-rpc-dashboard.ts`
- `15-full-node.ts`
- `16-light-client.ts`

Each exercise has an optional live path behind an environment variable: `14-rpc-dashboard.ts` queries the public testnet RPC by default (set `CKB_RUN_RPC_LIVE=0` to force pure dry-run), `15-full-node.ts` reads a local node when `CKB_RUN_NODE_LIVE=1`, and `16-light-client.ts` probes a local `ckb-light-client` when `CKB_RUN_LIGHT_LIVE=1`.

## Running the Week 5 exercises

The Week 5 production package uses the same typed Node workflow and runs cleanly with no funded credentials.

```bash
cd week5/production
npm test
```

The exercise entry points are:

- `17-rgbpp-explorer.ts`
- `18-token-dex.ts`
- `19-nft-marketplace.ts`
- `20-mainnet-deployment.ts`

Optional live reads and dry-run behavior:

- `17-rgbpp-explorer.ts` is dry-run by default and can attempt a read-only public testnet query with `CKB_RUN_RGBPP_LIVE=1`.
- `18-token-dex.ts` is pure dry-run.
- `19-nft-marketplace.ts` is pure dry-run.
- `20-mainnet-deployment.ts` is pure dry-run and also exposes `npm run checklist` for the concise operational checklist.

## Running the Week 6 exercises

The Week 6 protocol-design package uses the same typed Node workflow and runs cleanly with no funded credentials.

```bash
cd week6/protocol-design
npm test
```

The exercise entry points are:

- `21-protocol-blueprint.ts`
- `22-molecule-capacity-planner.ts`
- `23-timelock-refund-engine.ts`
- `24-indexer-monitoring-audit.ts`

The capstone is dry-run by default. It models a milestone escrow / launchpad protocol where launch cells, milestone cells, contribution receipts, treasury cells, time-locked refunds, capacity planning, indexing, monitoring, and audit checks are all treated as protocol design surfaces.

## Running the Week 7 exercises

The Week 7 app-integration package uses the same typed Node workflow and runs cleanly with no funded credentials, live RPC, or broadcast path.

```bash
cd week7/app-integration
npm test
```

The exercise entry points are:

- `25-transaction-builder.ts`
- `26-wallet-signing-preview.ts`
- `27-indexer-query-layer.ts`
- `28-frontend-read-model.ts`

Week 7 turns the Week 6 protocol into an app pipeline: index live cells, assemble valid replacements, preview the exact move, sign with the right wallet boundary, and verify before broadcast.

## Running the Week 8 exercises

The Week 8 Fiber infrastructure package uses the same typed Node workflow and runs cleanly with no funded credentials, live Fiber node, or broadcast path.

```bash
cd week8/fiber-infrastructure
npm test
```

The exercise entry points are:

- `29-learning-to-hackathon-brief.ts`
- `30-fiber-node-health-model.ts`
- `31-channel-routing-diagnostics.ts`
- `32-build-submission-readiness.ts`

Week 8 wraps the seven-week learning phase by turning theory into a hackathon-ready infrastructure direction: FiberOps Dashboard, a Fiber node dashboard and monitoring project focused on node health, channel state, routing confidence, payment failure diagnostics, alerts, and an honest data-source boundary.

## Running the Week 9 exercises

The Week 9 FiberOps source-truth package uses the same typed Node workflow and runs cleanly with no funded credentials, live Fiber node, or broadcast path.

```bash
cd week9/fiberops-source-truth
npm test
```

The exercise entry points are:

- `33-source-backed-observation-model.ts`
- `34-fiberops-collector-boundary.ts`
- `35-diagnostics-from-evidence.ts`
- `36-hackathon-demo-truth-check.ts`

Week 9 starts the hackathon build phase by aligning FiberOps with the current real-source product direction: Fiber RPC, CKB RPC, public routing data, local persistence, source coverage, read-only diagnostics, and explicit gaps for metrics, WebSocket events, logs, safe RPC posture, and optional CCH evidence.

## Running the Week 10 exercises

The Week 10 Reef build-contracts package uses the same typed Node workflow and runs cleanly with no funded credentials, live Fiber node, hosted Reef deployment, or broadcast path.

```bash
cd week10/reef-build-contracts
npm test
```

The exercise entry points are:

- `37-reef-fiber-object-model.ts`
- `38-payment-route-diagnostics.ts`
- `39-ckb-cch-evidence-boundary.ts`
- `40-observation-storage-budget.ts`

Week 10 captures the technical build arc from the Reef repository: Fiber RPC rows became node, peer, channel, payment, graph, route, and CCH objects; payment failure diagnostics tied attempted routes back to channel and peer evidence; channel outpoints connected Fiber state to CKB funding checks; and retained observations had to stay bounded enough to support incident history.

## Running the Week 11 exercises

The Week 11 Fiber incident replay package uses the same typed Node workflow and runs cleanly with no funded credentials, live Fiber node, hosted Reef deployment, or broadcast path.

```bash
cd week11/fiber-incident-replay
npm test
```

The exercise entry points are:

- `41-fiber-incident-sequence.ts`
- `42-route-autopsy.ts`
- `43-funding-and-peer-correlation.ts`
- `44-recovery-without-causality.ts`

Week 11 turns Reef diagnostics into incident replay: prove a success, a routed failure, and a later matching success from retained Fiber payment rows; preserve attempted route details without inventing failed-hop attribution; correlate route edges with peer state and CKB funding evidence; and state recovery without claiming causal repair.

## Running the Week 12 exercises

The Week 12 Fiber settlement boundary package uses the same typed Node workflow and runs cleanly with no funded credentials, live Fiber node, hosted Reef deployment, or broadcast path.

```bash
cd week12/fiber-settlement-boundary
npm test
```

The exercise entry points are:

- `45-channel-as-ckb-state-machine.ts`
- `46-commitment-and-revocation-model.ts`
- `47-settlement-evidence-tracker.ts`
- `48-watchtower-and-dispute-boundary.ts`

Week 12 follows Fiber channel state back to CKB: a funded channel becomes a CKB-anchored state machine, commitment numbers separate latest state from stale state, close transactions require confirmation depth before final settlement, and watchtower or dispute posture stays unknown unless a real source exposes evidence.

## Running the Week 13 exercises

The Week 13 force-close TLC reconciliation package uses the same typed Node workflow and runs cleanly with deterministic local fixtures only: no Fiber node, CKB RPC, funded wallet, hosted Reef deployment, or broadcast path is required.

```bash
cd week13/force-close-tlc-reconciliation
npm test
```

The exercise entry points are:

- `49-force-close-tlc-outcomes.ts`
- `50-exact-tlc-proof-mapping.ts`
- `51-correlated-state-reconciliation.ts`
- `52-idempotent-replay-and-retention.ts`

Week 13 keeps the CKB/Fiber evidence boundary honest after a force close: map proofs to exact TLC identities, reject partial-hash and cross-direction shortcuts, leave missing or ambiguous evidence unknown, scope correlations to their payment session and tenant, apply duplicate observations once, and retain preimages until every relevant exact proof resolves.

## Running the Week 14 exercises

The Week 14 package models operational recovery with deterministic local state and Node's built-in APIs. It does not open a real Fiber database or mutate a node data directory.

```bash
cd week14/durable-recovery-storage
npm test
```

The exercise entry points are:

- `53-durable-write-boundaries.ts`
- `54-ordered-idempotent-migrations.ts`
- `55-backup-restore-integrity.ts`
- `56-restart-recovery-invariants.ts`

Week 14 makes recovery explicit: publish correlated records atomically, migrate through verified ordered edges, distrust backup images until identity and integrity checks pass, and rebuild restart work from durable intent plus exact committed chain evidence.

## Running the Week 15 exercises

```bash
cd week15/reestablishment-and-peer-resilience
npm test
```

The exercise entry points are:

- `57-channel-reestablishment-ordering.ts`
- `58-attempt-scoped-retry.ts`
- `59-gossip-sync-recovery.ts`
- `60-adversarial-peer-budgets.ts`

Week 15 makes reconnect work explicit: verify channel state before replay, retry only exact failed attempts, advance gossip checkpoints only through contiguous verified messages, rotate stalled peers, and bound inbound work before expensive processing.

## Running the Week 16 exercises

```bash
cd week16/hosted-lsp-synthesis
npm test
```

The exercise entry points are:

- `61-tenant-isolated-data-plane.ts`
- `62-typed-remote-signing.ts`
- `63-buffered-offline-delivery.ts`
- `64-mobile-to-ckb-settlement-synthesis.ts`

Week 16 keeps future architecture separate from released behavior while testing its core safety claims: tenant-scoped authorization, client-owned signing authority, durable exact-TLC buffering rather than an internal balance, and a full evidence trace from mobile intent to confirmed CKB settlement.

## Running the Week 17 exercises

```bash
cd week17/hosted-lsp-production-readiness
npm test
```

The exercise entry points are:

- `65-crash-journaled-signer-continuation.ts`
- `66-fail-closed-wallet-policy.ts`
- `67-hosted-service-failure-containment.ts`
- `68-production-readiness-evidence-gate.ts`

Week 17 refuses to turn prototype confidence into a release claim. It crash-tests every signing continuation boundary, validates semantic wallet intent, contains tenant failures without disabling the public trampoline, and prints the authoritative evidence still missing from a production gate.

## Running the Week 18 exercises

```bash
cd week18/exact-force-close-snapshot-recovery
npm test
```

The exercise entry points are:

- `69-commitment-snapshot-selection.ts`
- `70-durable-shutdown-settlement-record.ts`
- `71-local-preimage-scope.ts`
- `72-exact-settlement-recovery-audit.ts`

Week 18 selects the commitment history actually published on CKB, makes its recovery evidence durable across actor loss and restart, and keeps node-global same-hash preimages from falsely fulfilling forwarded TLCs.

## Running the Week 19 exercises

```bash
cd week19/ckb-release-integrity-rollout
npm test
```

The exercise entry points are:

- `73-signed-artifact-verification.ts`
- `74-chain-compatibility-and-checkpoint.ts`
- `75-staged-node-rollout.ts`
- `76-release-evidence-manifest.ts`

Week 19 turns the official CKB v0.210.0 release metadata into executable operator gates: authenticate the exact artifact, bind it to the intended chain, expand through fresh canary observations, and refuse rollout without a verified restore path.

## Running the Week 20 exercises

```bash
cd week20/fiber-multi-address-operations
npm test
```

The exercise entry points are:

- `77-effective-listening-addresses.ts`
- `78-atomic-listener-startup.ts`
- `79-transport-independent-peer-identity.ts`
- `80-multi-address-reachability-audit.ts`

Week 20 follows Fiber’s merged multi-address listener support from configuration through socket startup, peer authentication, advertisement, and external reachability. A second configured address counts only when it binds and answers as the expected node.

## Running the Week 21 exercises

```bash
cd week21/payment-intent-boundaries
npm test
```

The exercise entry points are:

- `81-local-invoice-settlement.ts`
- `82-trampoline-hash-algorithm.ts`
- `83-routed-custom-records.ts`
- `84-dual-funded-udt-transaction.ts`

Week 21 follows merged Fiber fixes through four boundaries: only local payments settle local invoices, trampoline forwarding preserves the hash algorithm, routed sends preserve custom records, and dual-funded UDT transactions retain every required output, witness, and dependency.

## Documentation workflow

The hosted docs are the main public record of this learning process.

- Site URL: `https://ckb.danielasaboro.com/`
- Source: `docs/`
- Expected cadence: weekly updates through `October 1, 2026`

If you are contributing new material, keep the README, local exercises, and hosted docs aligned so the public learning path stays consistent.

### Previewing the docs locally

To run the Mintlify dev server against `docs/`:

```bash
cd docs
npx mintlify dev
```

The server prints `local → http://localhost:3000`.

Do not install `mintlify` globally with `pnpm add -g` — pnpm's strict peer resolution leaves unmet peers (`react`, `openapi-types`, ...) and the `mint` binary fails at runtime with `ERR_MODULE_NOT_FOUND`. `pnpm dlx mintlify` hits the same problem. `npx` resolves peers permissively, so it Just Works.

## Repository remote

`origin` is set to:

```text
https://github.com/danielAsaboro/CKBuilder.git
```
