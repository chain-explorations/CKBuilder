// Lesson 36 - Hackathon Demo Truth Check
//
// A source-backed demo has two categories: code-owned proof that the repository
// can provide, and operator/hosted proof that only a real environment can
// provide. Confusing those categories creates false submission claims.

type ProofOwner = "code-owned" | "operator-hosted";
type ProofStatus = "proved" | "partial" | "blocked" | "warning";

type ProofItem = {
  name: string;
  owner: ProofOwner;
  status: ProofStatus;
  evidence: string;
  honestDemoLine: string;
  nextAction: string;
};

const proofItems: ProofItem[] = [
  {
    name: "real-source collector architecture",
    owner: "code-owned",
    status: "proved",
    evidence: "FiberOps collects Fiber RPC, CKB RPC, public routing data, optional metrics, optional WebSocket, optional logs, CCH attempts, and local store state",
    honestDemoLine: "The app is no longer driven by sample channels or payments; rows come from configured sources.",
    nextAction: "keep source evidence visible in docs, settings, exports, and health APIs",
  },
  {
    name: "read-only RPC boundary",
    owner: "code-owned",
    status: "proved",
    evidence: "the Fiber RPC method surface is allowlisted for read-oriented methods and rejects payment, channel, peer, BTC, and rebalancing writes",
    honestDemoLine: "This release observes infrastructure; it does not operate the node.",
    nextAction: "design write actions only in a later permissioned operator spec",
  },
  {
    name: "deterministic diagnostics",
    owner: "code-owned",
    status: "proved",
    evidence: "alerts cover source status, unsafe public RPC posture, channel readiness, peer connection, liquidity, payment age, routing, and metrics when sources exist",
    honestDemoLine: "Alerts are computed from source evidence and local policy, not from display-only UI state.",
    nextAction: "keep diagnostic exports and source evidence aligned with alert copy",
  },
  {
    name: "local persistence",
    owner: "code-owned",
    status: "proved",
    evidence: "Prisma SQLite stores latest observations and retained alert history for fast navigation and exports",
    honestDemoLine: "The dashboard can render the latest stored real observation without refetching every page.",
    nextAction: "keep database files out of source control",
  },
  {
    name: "default public testnet mode",
    owner: "code-owned",
    status: "partial",
    evidence: "public Fiber RPC, CKB RPC, and public routing can prove real product flow, but not full operator telemetry",
    honestDemoLine: "The free testnet mode is real, but it is not a complete operator environment.",
    nextAction: "state the default source gaps before showing the dashboard",
  },
  {
    name: "Fiber Prometheus metrics",
    owner: "operator-hosted",
    status: "blocked",
    evidence: "FIBEROPS_FIBER_METRICS_URL is empty in the default public configuration",
    honestDemoLine: "Metric-backed gossip, CCH tracker, and node counters need an operator metrics endpoint.",
    nextAction: "run an operator-controlled Fiber node with metrics enabled",
  },
  {
    name: "WebSocket store changes",
    owner: "operator-hosted",
    status: "blocked",
    evidence: "FIBEROPS_FIBER_WS_URL is empty in the default public configuration",
    honestDemoLine: "The event timeline can show WebSocket events only after a real subscribe_store_changes source is configured.",
    nextAction: "configure a reachable Fiber WebSocket endpoint and keep polling visible until then",
  },
  {
    name: "Fiber logs",
    owner: "operator-hosted",
    status: "blocked",
    evidence: "FIBEROPS_FIBER_LOG_PATH is empty in the default public configuration",
    honestDemoLine: "Log-derived settlement, watchtower, CCH, transport, and runtime events are absent until a real log path is mounted.",
    nextAction: "mount a readable log path with redaction enabled",
  },
  {
    name: "safe RPC posture",
    owner: "operator-hosted",
    status: "blocked",
    evidence: "the default public Fiber RPC endpoint is unauthenticated HTTP and no Biscuit token is configured",
    honestDemoLine: "A public endpoint is useful for inspection, but safe hosted proof needs private binding or read-only Biscuit auth.",
    nextAction: "use localhost/private networking or configure FIBEROPS_BISCUIT_TOKEN",
  },
  {
    name: "CCH order proof",
    owner: "operator-hosted",
    status: "warning",
    evidence: "get_cch_order can return method not found on the default public endpoint",
    honestDemoLine: "CCH evidence is optional unless the demo promises CCH order coverage.",
    nextAction: "use a Fiber build with get_cch_order and CCH metrics, or keep CCH marked optional",
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function groupByOwner(items: ProofItem[]) {
  return items.reduce<Record<ProofOwner, ProofItem[]>>(
    (groups, item) => {
      groups[item.owner].push(item);
      return groups;
    },
    {
      "code-owned": [],
      "operator-hosted": [],
    },
  );
}

function summarize(items: ProofItem[]) {
  return items.reduce<Record<ProofStatus, number>>(
    (counts, item) => {
      counts[item.status] += 1;
      return counts;
    },
    {
      proved: 0,
      partial: 0,
      blocked: 0,
      warning: 0,
    },
  );
}

function printProofGroup(owner: ProofOwner, items: ProofItem[]) {
  printSection(owner === "code-owned" ? "1. Code-owned proof" : "2. Operator-hosted gaps");
  for (const item of items) {
    console.log(`${item.name}: ${item.status}`);
    console.log(`  evidence: ${item.evidence}`);
    console.log(`  demo:     ${item.honestDemoLine}`);
    console.log(`  action:   ${item.nextAction}`);
  }
}

function printDemoTruth(items: ProofItem[]) {
  printSection("3. Demo truth lines");
  for (const item of items) {
    console.log(`- ${item.honestDemoLine}`);
  }
}

function main() {
  const groups = groupByOwner(proofItems);
  const counts = summarize(proofItems);

  printProofGroup("code-owned", groups["code-owned"]);
  printProofGroup("operator-hosted", groups["operator-hosted"]);
  printDemoTruth(proofItems);

  printSection("4. Truth-check summary");
  for (const [status, count] of Object.entries(counts)) {
    console.log(`${status}: ${count}`);
  }

  assert(groups["code-owned"].length === 5, "Code-owned proof should include collectors, read-only boundary, diagnostics, store, and default mode");
  assert(groups["operator-hosted"].length === 5, "Hosted proof should include metrics, WebSocket, logs, safe RPC posture, and CCH");
  assert(groups["code-owned"].filter((item) => item.status === "proved").length === 4, "Most code-owned proof should be complete");
  assert(groups["operator-hosted"].some((item) => item.name === "safe RPC posture" && item.status === "blocked"), "Safe RPC posture requires real hosted configuration");
  assert(proofItems.every((item) => item.honestDemoLine.length > 0), "Every proof item needs an honest demo line");
  assert(!proofItems.some((item) => item.owner === "code-owned" && item.name.includes("Fiber Prometheus")), "Metrics proof is not code-owned in default mode");

  printSection("5. Week 9 invariant (demo truth)");
  console.log("  - Code can prove source handling, read-only boundaries, diagnostics, persistence, and default-mode behavior.");
  console.log("  - Hosted scoring needs operator metrics, WebSocket events, logs, safe RPC posture, and optional CCH evidence.");
  console.log("  - A strong demo says what is proved, what is partial, and what is blocked by missing sources.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("36-hackathon-demo-truth-check failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
