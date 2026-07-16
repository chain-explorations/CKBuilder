// Lesson 40 - Observation Storage Budget
//
// Once Reef keeps real Fiber and CKB evidence over time, persistence is part of
// the technical design. The collector has to retain enough history for incident
// diagnosis without writing an unbounded copy of every poll.

type Observation = {
  id: string;
  contentHash: string;
  source: "fiber-rpc" | "ckb-rpc" | "prometheus" | "websocket" | "logs";
  bytes: number;
  retainedForIncident: boolean;
};

type StoragePlan = {
  totalPolls: number;
  uniqueObservations: number;
  dedupedWrites: number;
  retainedBytes: number;
  prunedBytes: number;
};

const observations: Observation[] = [
  {
    id: "poll-1-fiber",
    contentHash: "fiber-a",
    source: "fiber-rpc",
    bytes: 12_000,
    retainedForIncident: true,
  },
  {
    id: "poll-2-fiber",
    contentHash: "fiber-a",
    source: "fiber-rpc",
    bytes: 12_000,
    retainedForIncident: true,
  },
  {
    id: "poll-3-fiber",
    contentHash: "fiber-b-failed-payment",
    source: "fiber-rpc",
    bytes: 14_000,
    retainedForIncident: true,
  },
  {
    id: "poll-3-ckb",
    contentHash: "ckb-funding-a",
    source: "ckb-rpc",
    bytes: 3_000,
    retainedForIncident: true,
  },
  {
    id: "poll-4-prom",
    contentHash: "metrics-a",
    source: "prometheus",
    bytes: 5_000,
    retainedForIncident: false,
  },
  {
    id: "poll-5-prom",
    contentHash: "metrics-a",
    source: "prometheus",
    bytes: 5_000,
    retainedForIncident: false,
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function buildStoragePlan(rows: Observation[]): StoragePlan {
  const seen = new Set<string>();
  let retainedBytes = 0;
  let prunedBytes = 0;
  let dedupedWrites = 0;

  for (const row of rows) {
    if (seen.has(row.contentHash)) {
      dedupedWrites += 1;
      continue;
    }

    seen.add(row.contentHash);

    if (row.retainedForIncident) retainedBytes += row.bytes;
    else prunedBytes += row.bytes;
  }

  return {
    totalPolls: rows.length,
    uniqueObservations: seen.size,
    dedupedWrites,
    retainedBytes,
    prunedBytes,
  };
}

function printPlan(plan: StoragePlan) {
  printSection("1. Storage budget");
  console.log(`poll rows:         ${plan.totalPolls}`);
  console.log(`unique writes:     ${plan.uniqueObservations}`);
  console.log(`deduped writes:    ${plan.dedupedWrites}`);
  console.log(`retained bytes:    ${plan.retainedBytes}`);
  console.log(`pruned bytes:      ${plan.prunedBytes}`);

  printSection("2. Retained evidence");
  for (const row of observations.filter((item) => item.retainedForIncident)) {
    console.log(`${row.id}: ${row.source}, ${row.contentHash}`);
  }
}

function main() {
  const plan = buildStoragePlan(observations);
  printPlan(plan);

  assert(plan.totalPolls === 6, "The exercise should account for every poll result");
  assert(plan.uniqueObservations === 4, "Duplicate content hashes should collapse to unique writes");
  assert(plan.dedupedWrites === 2, "Repeated unchanged Fiber and metrics observations should be deduped");
  assert(plan.retainedBytes > plan.prunedBytes, "Incident-relevant Fiber and CKB evidence should be retained");
  assert(observations.some((row) => row.source === "ckb-rpc" && row.retainedForIncident), "CKB funding evidence should be retained for incident context");

  printSection("3. Week 10 invariant (storage)");
  console.log("  - Real Fiber diagnostics need history, but every poll should not become a full new durable row.");
  console.log("  - Content-hash dedupe and retention windows are technical requirements, not polish.");
  console.log("  - Incident history should retain the Fiber and CKB evidence needed to explain a failure sequence.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("40-observation-storage-budget failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
