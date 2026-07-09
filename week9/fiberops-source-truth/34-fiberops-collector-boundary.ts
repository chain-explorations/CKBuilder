// Lesson 34 - FiberOps Collector Boundary
//
// FiberOps is useful only if the collector boundary is explicit. This exercise
// maps the live-source surface into read-only observations and names the source
// gaps instead of letting the UI imply full coverage.

type BoundaryStatus = "readable" | "optional" | "source-gap" | "warning";

type SourceBoundary = {
  source: string;
  requiredForHostedProof: boolean;
  readOnlyInputs: string[];
  forbiddenWrites: string[];
  dashboardUses: string[];
  status: BoundaryStatus;
  evidence: string;
  gapBehavior: string;
};

const boundaries: SourceBoundary[] = [
  {
    source: "Fiber JSON-RPC",
    requiredForHostedProof: true,
    readOnlyInputs: [
      "node_info",
      "list_peers",
      "list_channels",
      "list_payments",
      "get_payment",
      "get_cch_order",
      "parse_invoice",
      "graph_nodes",
      "graph_channels",
    ],
    forbiddenWrites: ["send_payment", "send_payment_with_router", "open_channel", "shutdown_channel", "connect_peer"],
    dashboardUses: ["node identity", "peers", "channels", "payments", "routing graph", "CCH lookup attempts"],
    status: "readable",
    evidence: "default public testnet Fiber RPC can return real node, channel, peer, payment, and graph rows",
    gapBehavior: "if Fiber RPC is unavailable, show empty real rows and source unavailable state",
  },
  {
    source: "CKB RPC",
    requiredForHostedProof: true,
    readOnlyInputs: ["get_tip_header", "get_transaction"],
    forbiddenWrites: ["send_transaction"],
    dashboardUses: ["funding transaction checks", "chain source health"],
    status: "readable",
    evidence: "testnet CKB RPC can prove tip health and bounded channel funding transaction status",
    gapBehavior: "funding status remains unknown when CKB RPC is absent",
  },
  {
    source: "Public routing data",
    requiredForHostedProof: true,
    readOnlyInputs: ["public testnet topology rows"],
    forbiddenWrites: [],
    dashboardUses: ["public topology fallback", "route context"],
    status: "readable",
    evidence: "api-dashboard.fiber.channel provides public topology for inspection",
    gapBehavior: "routing falls back only when local Fiber graph rows are empty; it never proves private liquidity",
  },
  {
    source: "Fiber Prometheus metrics",
    requiredForHostedProof: true,
    readOnlyInputs: ["channel metrics", "peer metrics", "payment metrics", "gossip metrics", "CCH tracker metrics"],
    forbiddenWrites: [],
    dashboardUses: ["gossip pressure", "metric-backed health", "CCH metric evidence"],
    status: "source-gap",
    evidence: "FIBEROPS_FIBER_METRICS_URL is not configured in default public testnet mode",
    gapBehavior: "metrics-dependent diagnostics say not configured instead of synthesizing counters",
  },
  {
    source: "Fiber WebSocket",
    requiredForHostedProof: true,
    readOnlyInputs: ["subscribe_store_changes"],
    forbiddenWrites: [],
    dashboardUses: ["event timeline", "store-change evidence"],
    status: "source-gap",
    evidence: "FIBEROPS_FIBER_WS_URL is not configured in default public testnet mode",
    gapBehavior: "polling remains active and event rows stay empty unless a real subscription emits notifications",
  },
  {
    source: "Fiber logs",
    requiredForHostedProof: true,
    readOnlyInputs: ["operator-provided log tail"],
    forbiddenWrites: [],
    dashboardUses: ["redacted timeline events", "watchtower, settlement, CCH, gossip, and runtime evidence"],
    status: "source-gap",
    evidence: "FIBEROPS_FIBER_LOG_PATH is not configured in default public testnet mode",
    gapBehavior: "timeline categories appear only when real log lines or WebSocket payloads contain them",
  },
  {
    source: "CCH order lookup",
    requiredForHostedProof: false,
    readOnlyInputs: ["get_cch_order for payment hashes already seen in list_payments"],
    forbiddenWrites: ["send_btc", "receive_btc"],
    dashboardUses: ["optional cross-chain order status"],
    status: "warning",
    evidence: "default public Fiber RPC can return method-not-found for get_cch_order",
    gapBehavior: "report warning by default; promote to source gap only when FIBEROPS_REQUIRE_CCH_ORDERS=true",
  },
  {
    source: "Local SQLite store",
    requiredForHostedProof: true,
    readOnlyInputs: ["latest stored observation", "retained alert history"],
    forbiddenWrites: [],
    dashboardUses: ["fast navigation", "latest source state", "alert history", "diagnostic export"],
    status: "readable",
    evidence: "FiberOps stores real observations locally with Prisma SQLite",
    gapBehavior: "refresh APIs can return collected observations even when persistence reports an error",
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function findBoundary(source: string): SourceBoundary {
  const boundary = boundaries.find((item) => item.source === source);
  assert(boundary, `Missing source boundary for ${source}`);
  return boundary;
}

function summarizeBoundaries() {
  return boundaries.reduce<Record<BoundaryStatus, number>>(
    (counts, boundary) => {
      counts[boundary.status] += 1;
      return counts;
    },
    {
      readable: 0,
      optional: 0,
      "source-gap": 0,
      warning: 0,
    },
  );
}

function printBoundaryTable() {
  printSection("1. Read-only observation boundary");
  for (const boundary of boundaries) {
    console.log(`${boundary.source}: ${boundary.status}`);
    console.log(`  reads: ${boundary.readOnlyInputs.join(", ")}`);
    console.log(`  uses:  ${boundary.dashboardUses.join(", ")}`);
    console.log(`  gap:   ${boundary.gapBehavior}`);
  }
}

function printForbiddenWrites() {
  printSection("2. Forbidden operator actions");
  for (const boundary of boundaries.filter((item) => item.forbiddenWrites.length > 0)) {
    console.log(`${boundary.source}: ${boundary.forbiddenWrites.join(", ")}`);
  }
}

function main() {
  const counts = summarizeBoundaries();

  printBoundaryTable();
  printForbiddenWrites();

  printSection("3. Boundary summary");
  for (const [status, count] of Object.entries(counts)) {
    console.log(`${status}: ${count}`);
  }

  assert(findBoundary("Fiber JSON-RPC").readOnlyInputs.includes("list_channels"), "Fiber RPC should include channel observation");
  assert(findBoundary("Fiber JSON-RPC").forbiddenWrites.includes("open_channel"), "The first release must reject write actions");
  assert(findBoundary("CKB RPC").readOnlyInputs.includes("get_transaction"), "CKB RPC should back funding transaction checks");
  assert(findBoundary("Public routing data").gapBehavior.includes("private liquidity"), "Public routing must not prove private liquidity");
  assert(counts["source-gap"] === 3, "Metrics, WebSocket, and logs should stay visible source gaps by default");
  assert(findBoundary("CCH order lookup").status === "warning", "CCH should be optional unless explicitly required");
  assert(boundaries.every((boundary) => boundary.gapBehavior.length > 0), "Every source boundary needs a gap behavior");

  printSection("4. Week 9 invariant (collector boundary)");
  console.log("  - FiberOps collectors read from real sources and do not perform operator actions.");
  console.log("  - Public topology can provide context, but it cannot prove private route success.");
  console.log("  - Missing metrics, WebSocket events, logs, or CCH support must remain visible source states.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("34-fiberops-collector-boundary failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
