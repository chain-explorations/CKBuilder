# CKBuilder: weekly progress report

**Repository:** https://github.com/chain-explorations/CKBuilder
**Published docs:** https://ckb.danielasaboro.com/
**Period covered:** 12 May 2026 to 16 October 2026 (with a status note through 20 December 2026)
**Prepared:** 20 December 2026

## 1. Where the written material lives

The weekly folders on GitHub (`week1/` … `week20/`) contain only the runnable TypeScript exercises. The written lesson for each week is an `.mdx` page (Markdown with components) under `docs/week-N/`, and the same pages are published at ckb.danielasaboro.com. That is why the week folders look like code only. Each week in the tables below links to both the GitHub source page and the published page.

Two things exist locally and are not on GitHub yet (details in section 5):

- Week 21 (1 October), which adds four exercises and one lesson page.
- The CKBuilder learning platform, a separate application built from 26 September onward, which has never been pushed.

## 2. Summary

| Measure | Value |
| --- | --- |
| Weekly lessons published | 20 on GitHub and the site (weeks 1 to 20), plus week 21 written locally |
| Runnable exercises | 80 on GitHub (`01` to `80`), 84 including week 21 |
| Reference Rust contracts | 2 (hash lock, counter type script) |
| Learning platform (separate app) | 11 commits, roughly 26,000 lines, 53 authored exercises, 6 checkpoints, 36 to 38 automated tests passing |
| Evidence base behind the platform curriculum | 47 knowledge components, 105 catalogued developer errors in 19 classes, 30-item concept inventory, 19 node-verified chain fixtures |

Every weekly commit from May to September landed on a Thursday, one lesson plus four or five exercises per week, without a missed week.

## 3. Weeks 1 to 16 (May to August 2026)

| Week | Date | Topic | Exercises | Lesson |
| --- | --- | --- | --- | --- |
| 1 | 13 May | From Solana to CKB: cells, capacity, transactions, state replacement | 01 to 04 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-1/from-solana-to-ckb.mdx) · [site](https://ckb.danielasaboro.com/week-1/from-solana-to-ckb) |
| 2 | 21 May | Scripts, validators and state: lock and type scripts, hash lock, error decoding, counter client; two Rust contracts | 05 to 08 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-2/scripts-validators-and-state.mdx) · [site](https://ckb.danielasaboro.com/week-2/scripts-validators-and-state) |
| 3 | 28 May | Tokens and composability: xUDT, Spore, Omnilock, cell management | 09 to 13 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-3/protocols-dont-own-assets-cells-do.mdx) · [site](https://ckb.danielasaboro.com/week-3/protocols-dont-own-assets-cells-do) |
| 4 | 4 June | Infrastructure: RPC dashboard, full node, light client | 14 to 16 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-4/trust-is-a-storage-decision.mdx) · [site](https://ckb.danielasaboro.com/week-4/trust-is-a-storage-decision) |
| 5 | 11 June | Production patterns: RGB++ explorer, token DEX, NFT marketplace, mainnet deployment checklist | 17 to 20 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-5/production-is-where-cells-meet-the-real-world.mdx) · [site](https://ckb.danielasaboro.com/week-5/production-is-where-cells-meet-the-real-world) |
| 6 | 18 June | Protocol design capstone: milestone escrow and launchpad protocol, Molecule capacity planning, timelock refunds, indexer and monitoring audit | 21 to 24 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-6/apps-are-cell-graphs.mdx) · [site](https://ckb.danielasaboro.com/week-6/apps-are-cell-graphs) |
| 7 | 25 June | App integration: transaction builder, wallet signing preview, indexer query layer, frontend read model | 25 to 28 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-7/the-app-is-the-transaction-pipeline.mdx) · [site](https://ckb.danielasaboro.com/week-7/the-app-is-the-transaction-pipeline) |
| 8 | 2 July | Bridge into Fiber Network infrastructure: project brief, node health model, routing diagnostics, build readiness | 29 to 32 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-8/from-learning-to-fiber-infrastructure.mdx) · [site](https://ckb.danielasaboro.com/week-8/from-learning-to-fiber-infrastructure) |
| 9 | 9 July | Source-backed FiberOps: observation model, read-only collector boundary, evidence-derived diagnostics, demo truth check | 33 to 36 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-9/source-backed-fiberops.mdx) · [site](https://ckb.danielasaboro.com/week-9/source-backed-fiberops) |
| 10 | 16 July | Reef build week: Fiber object model, payment route diagnostics, CKB funding evidence, observation storage budget | 37 to 40 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-10/building-reef-payment-doctor.mdx) · [site](https://ckb.danielasaboro.com/week-10/building-reef-payment-doctor) |
| 11 | 23 July | Fiber incident replay: success, failure and recovery sequences, route autopsy, peer correlation | 41 to 44 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-11/replaying-fiber-failure.mdx) · [site](https://ckb.danielasaboro.com/week-11/replaying-fiber-failure) |
| 12 | 29 July | Fiber settlement boundary: channel as CKB state machine, commitment and revocation, settlement evidence, watchtower limits | 45 to 48 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-12/from-fiber-channels-to-ckb-settlement.mdx) · [site](https://ckb.danielasaboro.com/week-12/from-fiber-channels-to-ckb-settlement) |
| 13 | 6 August | Force-close TLC reconciliation: exact proof mapping, correlated state, idempotent replay and retention | 49 to 52 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-13/reconciling-tlcs-after-force-close.mdx) · [site](https://ckb.danielasaboro.com/week-13/reconciling-tlcs-after-force-close) |
| 14 | 13 August | Durable recovery and storage: atomic write boundaries, ordered migrations, backup and restore integrity, restart invariants | 53 to 56 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-14/durable-storage-migrations-and-restart-recovery.mdx) · [site](https://ckb.danielasaboro.com/week-14/durable-storage-migrations-and-restart-recovery) |
| 15 | 20 August | Reestablishment and peer resilience: reconnect ordering, attempt-scoped retry, gossip recovery, adversarial peer budgets | 57 to 60 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-15/reestablishment-retry-and-peer-resilience.mdx) · [site](https://ckb.danielasaboro.com/week-15/reestablishment-retry-and-peer-resilience) |
| 16 | 27 August | Hosted LSP synthesis: tenant-isolated data plane, typed remote signing, buffered offline delivery, mobile-to-CKB settlement trace | 61 to 64 | [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-16/from-mobile-client-to-ckb-settlement.mdx) · [site](https://ckb.danielasaboro.com/week-16/from-mobile-client-to-ckb-settlement) |

## 4. September and October 2026, week by week

### Week 17: 1 to 7 September (committed 3 September)

**From hosted LSP proof of concept to production readiness.** Turned the open gaps in Fiber's hosted LSP design ([fiber#1625](https://github.com/nervosnetwork/fiber/issues/1625), [fiber#1623](https://github.com/nervosnetwork/fiber/pull/1623)) into executable acceptance criteria.

- Exercise 65: crash-journaled signer continuation. Persist, verify, apply and emit once, with a crash injected after every durable boundary.
- Exercise 66: fail-closed wallet policy. The wallet reconstructs the proposed state transition and checks tenant scope, counters, balance conservation and the exact TLC before signing.
- Exercise 67: hosted service failure containment.
- Exercise 68: production readiness evidence gate.
- Lesson: [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-17/from-hosted-lsp-poc-to-production-readiness.mdx) · [site](https://ckb.danielasaboro.com/week-17/from-hosted-lsp-poc-to-production-readiness). 9 files, about 400 lines added.

### Week 18: 8 to 14 September (committed 10 September)

**Selecting the exact force-close snapshot.** Based on Fiber [PR #1649](https://github.com/nervosnetwork/fiber/pull/1649) and [PR #1651](https://github.com/nervosnetwork/fiber/pull/1651), both merged that week. Explains why reconciliation must use the commitment actually published on CKB, not current channel memory, and why node-global preimages cannot settle forwarded TLCs.

- Exercise 69: commitment snapshot selection from the on-chain commitment number.
- Exercise 70: durable shutdown settlement record and the safe deletion order.
- Exercise 71: local preimage scope.
- Exercise 72: exact settlement recovery audit.
- Lesson: [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-18/selecting-the-exact-force-close-snapshot.mdx) · [site](https://ckb.danielasaboro.com/week-18/selecting-the-exact-force-close-snapshot). 9 files, about 220 lines added.

### Week 19: 15 to 21 September (committed 17 September)

**Verifying and rolling out a CKB release.** Built around CKB [v0.210.0](https://github.com/nervosnetwork/ckb/releases/tag/v0.210.0), released 17 September. Moves one layer down from channel state to the node binary itself.

- Exercise 73: signed artifact verification binding version, filename, platform, digest and signer.
- Exercise 74: chain compatibility and checkpoint binding (chain identity, consensus version, activation epoch, minimum node version, confirmed assume-valid hash).
- Exercise 75: staged node rollout, one failure domain at a time.
- Exercise 76: release evidence manifest.
- Lesson: [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-19/verifying-and-rolling-out-ckb-releases.mdx) · [site](https://ckb.danielasaboro.com/week-19/verifying-and-rolling-out-ckb-releases). 9 files, about 240 lines added.

### Week 20: 22 to 28 September (committed 24 September)

**Operating Fiber on multiple network addresses.** Based on Fiber [PR #1642](https://github.com/nervosnetwork/fiber/pull/1642), merged 24 September, which adds `fiber.listening_addrs`.

- Exercise 77: effective listening address derivation with primary-first ordering and duplicate rejection.
- Exercise 78: atomic listener startup, so partial binds are visible failures rather than silent degradation.
- Exercise 79: transport-independent peer identity.
- Exercise 80: multi-address reachability audit.
- Lesson: [GitHub](https://github.com/chain-explorations/CKBuilder/blob/main/docs/week-20/operating-fiber-on-multiple-network-addresses.mdx) · [site](https://ckb.danielasaboro.com/week-20/operating-fiber-on-multiple-network-addresses). 9 files, about 200 lines added.

This is the last commit currently on GitHub.

### Week of 25 September to 1 October

Two streams of work this week.

**CKBuilder learning platform built (26 and 27 September).** A separate Next.js and PostgreSQL application that turns the study material into an interactive course. Nine commits on the main branch and two on a progression branch, about 26,000 lines in total. It is local only; see section 5.

- Wallet-owned accounts (JoyID and UTXO Global signing with a server-issued challenge; no seed phrases, no transactions at sign-in).
- Six modules with authored exercises, checkpoints, transfer variants and source citations; a short diagnostic that places the learner; prerequisite progression; misconception repair; delayed independent mastery.
- Browser coding with Monaco, TypeScript and CCC previews, ZIP export and a transaction inspector.
- Isolated grading: a durable job queue and a worker that only runs inside gVisor sandboxes (no network, read-only mounts, CPU, memory and time limits). Rust compiles offline and CKB tasks run real transaction fixtures with `ckb-testtool` and CKB-VM.
- Counter capstone on a local CKB 0.208.0 development chain. The reviewed contract was deployed and a cell was created and incremented through the real API; an invalid transition was rejected. Receipts are recorded in the verification log.
- Contextual tutor with authored fallbacks, so the platform works without AI credentials. Off-chain XP ledger, opt-in leaderboards, private study squads, structured peer discussion, reviewed learner explanations that an operator can promote into lessons, reports for human triage.
- Verified 26 September: typecheck, 24 tests, 120 authored TypeScript cases, 36 Rust and CKB-VM cases, production build. Release gates (Linux gVisor worker, real wallet smoke tests, AI provider, accessibility audit, pilot) are listed in the implementation ledger.

**Week 21 written (1 October): preserving payment intent across Fiber boundaries.** Traces four Fiber fixes merged between 29 September and 1 October ([#1671](https://github.com/nervosnetwork/fiber/pull/1671), [#1672](https://github.com/nervosnetwork/fiber/pull/1672), [#1673](https://github.com/nervosnetwork/fiber/pull/1673), [#1675](https://github.com/nervosnetwork/fiber/pull/1675)).

- Exercise 81: local invoice settlement requires local ownership.
- Exercise 82: trampoline forwards must preserve the payment hash algorithm.
- Exercise 83: routed custom records are payment intent and must survive routing.
- Exercise 84: dual-funded UDT transactions must keep every output, witness and cell dependency.
- 9 files, about 420 lines. Committed locally, not yet pushed.

### Week of 6 to 12 October

**Learner-journey fixes to the platform (8 October).** Re-ran the full check against the working tree: typecheck passed, 120 authored cases passed, 38 tests passed.

- Quiz options were answer-first in 17 of 20 quizzes and all 20 transfer variants; options are now shuffled per question with a stable order.
- Guests get immediate right or wrong feedback through a stateless practice check that stores nothing and awards no XP.
- Each code exercise's preview now starts from that exercise's own sample input instead of a shared capacity object.
- Guest drafts are kept in the browser and imported on sign-in.

### Week of 13 to 19 October

**Evidence-backed curriculum and the node as grader (13 to 16 October).** A deliberate "deeper, not bigger" pass over the platform content, so that every exercise can show why it exists.

- Wrote the evidence base from primary sources: 47 knowledge components derived from the CKB RFCs, the `ckb` and `ckb-vm` source, `ckb-std` and the system scripts, with file and line citations, plus 24 tutorial claims the sources contradict; 105 real developer errors collected from GitHub issues and Nervos Talk, ranked into 19 classes; a 30-item concept inventory with a 10-item short form for pre, post and delayed measurement.
- Built chain fixtures: 19 protocol claims expressed as transactions submitted to a pinned CKB 0.208.0 devnet. All 19 matched the node's verdict, with verbatim errors and transaction hashes recorded.
- Cut the curriculum from 60 to 53 exercises. Twenty-two were removed because they taught no CKB knowledge component or duplicated another; nine were added from what the node actually says (fee rejections, the SDK rounding a cell up to occupied size, decoding `since`, Unknown versus Dead resolution errors, secp256k1 error codes, `ScriptNotFound` under the wrong `hash_type`, verification order, `outputs_validator`, an adversarial counter type script).
- Two findings where the node corrected the old content: CCC's `Transaction.from` silently raises an output's capacity to its occupied size, so an SDK-built transaction can never show the 61 CKB rejection; and the relative-block `since` for 1,000 blocks is `0x80000000000003e8`, not the `0xc0…` form, which is a relative timestamp.
- Added `verify:chain`, `check:evidence` and `ci:content` scripts plus a GitHub Actions workflow that fails on any exercise without evidence or any fixture the node did not confirm. Verified 15 October in a clean Linux container: typecheck, 62 authored cases, 19 of 19 fixtures, 36 tests passed.
- A separate research note on CKB capabilities for learners and the ecosystem (16 October).

### 17 October to 20 December

Work was paused. Access to the development machine was lost in mid-October and regained in December. The work above was recovered intact. This report, the commit of the October platform work, and the push of the missing material are the first actions since regaining access, and work on the learning platform resumes from here.

## 5. What is on GitHub and what is not yet

| Item | Where it is | Status |
| --- | --- | --- |
| Weeks 1 to 20 lessons and exercises 01 to 80 | GitHub `main` (last commit 24 September) and ckb.danielasaboro.com | Public |
| Week 21 lesson and exercises 81 to 84 | Local `content` repository, 2 commits ahead of GitHub | Ready to push |
| Learning platform, commits of 26 and 27 September (11 commits, two branches) | Local `learning-platform` repository, no remote | Needs a new GitHub repository, then push |
| Platform work of 8 and 15 October (evidence docs, chain fixtures, curriculum cuts, CI workflow, updated README and VERIFICATION) | Local working tree | Committed on 20 December, ready to push with the above |
| Evidence documents (`docs/evidence/*.md`, `chain-evidence.json`) | Inside the learning platform repository | Pushed with the platform |
| This report | `content/reports/` | Pushed with week 21 |

## 6. Next steps

1. Push week 21 and this report to the public repository, and publish the learning platform repository.
2. Register gVisor in the local Linux VM again so the authoritative grading worker can run, and re-verify the Rust and CKB-VM runner.
3. Finish the remaining release gates: Linux worker acceptance run, real wallet smoke tests, tutor provider configuration, accessibility audit.
4. Run the planned 15 to 20 developer pilot with the concept inventory as the pre and post measure.
