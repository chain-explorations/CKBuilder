// Lesson 30 - Fiber Node Health Model
//
// A dashboard is only useful if it has an opinionated model of health. This
// exercise turns raw node-style signals into an operator-facing status.

type NodeSignal = {
  nodeId: string;
  alias: string;
  source: "mock" | "fiber-rpc" | "cache";
  online: boolean;
  uptimeMinutes: number;
  peerCount: number;
  channelCount: number;
  pendingChannelCount: number;
  lastEventAgeSeconds: number;
  rpcLatencyMs: number;
  paymentFailureRate: number;
};

type HealthLevel = "healthy" | "degraded" | "critical";

type HealthFinding = {
  level: HealthLevel;
  signal: string;
  reason: string;
  operatorAction: string;
};

type NodeHealthView = {
  nodeId: string;
  alias: string;
  source: NodeSignal["source"];
  level: HealthLevel;
  readiness: "ready" | "limited" | "offline";
  findings: HealthFinding[];
};

const sampleNodes: NodeSignal[] = [
  {
    nodeId: "fiber-node-alpha",
    alias: "alpha-local",
    source: "fiber-rpc",
    online: true,
    uptimeMinutes: 1_860,
    peerCount: 12,
    channelCount: 9,
    pendingChannelCount: 0,
    lastEventAgeSeconds: 8,
    rpcLatencyMs: 42,
    paymentFailureRate: 0.04,
  },
  {
    nodeId: "fiber-node-beta",
    alias: "beta-lab",
    source: "mock",
    online: true,
    uptimeMinutes: 94,
    peerCount: 2,
    channelCount: 1,
    pendingChannelCount: 3,
    lastEventAgeSeconds: 260,
    rpcLatencyMs: 310,
    paymentFailureRate: 0.22,
  },
  {
    nodeId: "fiber-node-gamma",
    alias: "gamma-offline",
    source: "cache",
    online: false,
    uptimeMinutes: 0,
    peerCount: 0,
    channelCount: 4,
    pendingChannelCount: 0,
    lastEventAgeSeconds: 1_900,
    rpcLatencyMs: 0,
    paymentFailureRate: 0.61,
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function worstLevel(findings: HealthFinding[]): HealthLevel {
  if (findings.some((finding) => finding.level === "critical")) return "critical";
  if (findings.some((finding) => finding.level === "degraded")) return "degraded";
  return "healthy";
}

function evaluateNode(signal: NodeSignal): NodeHealthView {
  const findings: HealthFinding[] = [];

  if (!signal.online) {
    findings.push({
      level: "critical",
      signal: "offline node",
      reason: "node is not reachable from the selected data source",
      operatorAction: "restart the node or verify network access before debugging channels",
    });
  }

  if (signal.online && signal.peerCount < 3) {
    findings.push({
      level: "degraded",
      signal: "low peer count",
      reason: `only ${signal.peerCount} peers are connected`,
      operatorAction: "check peer configuration, advertised address, and firewall rules",
    });
  }

  if (signal.channelCount === 0) {
    findings.push({
      level: "degraded",
      signal: "no active channels",
      reason: "the node cannot route payments without active channels",
      operatorAction: "open or restore channels before presenting the node as payment-ready",
    });
  }

  if (signal.pendingChannelCount > signal.channelCount) {
    findings.push({
      level: "degraded",
      signal: "many pending channels",
      reason: `${signal.pendingChannelCount} pending channels outnumber ${signal.channelCount} active channels`,
      operatorAction: "review channel handshakes and funding confirmation state",
    });
  }

  if (signal.lastEventAgeSeconds > 600) {
    findings.push({
      level: signal.online ? "degraded" : "critical",
      signal: "stale events",
      reason: `last node event is ${signal.lastEventAgeSeconds}s old`,
      operatorAction: "confirm the event stream is still connected and the source is not stale",
    });
  }

  if (signal.rpcLatencyMs > 250) {
    findings.push({
      level: "degraded",
      signal: "slow node RPC",
      reason: `RPC latency is ${signal.rpcLatencyMs}ms`,
      operatorAction: "check host load, RPC endpoint locality, and request timeout settings",
    });
  }

  if (signal.paymentFailureRate > 0.5) {
    findings.push({
      level: "critical",
      signal: "payment failure spike",
      reason: `${Math.round(signal.paymentFailureRate * 100)}% of recent payments failed`,
      operatorAction: "pause demo claims of payment readiness and inspect route failures first",
    });
  } else if (signal.paymentFailureRate > 0.15) {
    findings.push({
      level: "degraded",
      signal: "elevated payment failures",
      reason: `${Math.round(signal.paymentFailureRate * 100)}% of recent payments failed`,
      operatorAction: "inspect routing errors, channel liquidity, and peer stability",
    });
  }

  const level = worstLevel(findings);
  const readiness = !signal.online ? "offline" : level === "healthy" ? "ready" : "limited";

  return {
    nodeId: signal.nodeId,
    alias: signal.alias,
    source: signal.source,
    level,
    readiness,
    findings,
  };
}

function printHealthViews(views: NodeHealthView[]) {
  printSection("1. Node health overview");
  for (const view of views) {
    console.log(`${view.alias} (${view.source}) -> ${view.level}, ${view.readiness}`);
    for (const finding of view.findings) {
      console.log(`  - ${finding.signal}: ${finding.reason}`);
      console.log(`    action: ${finding.operatorAction}`);
    }
  }
}

function printDashboardFields() {
  printSection("2. Dashboard fields");
  console.log("  - node alias and id");
  console.log("  - data source: mock, live Fiber RPC, or cache");
  console.log("  - online/offline state");
  console.log("  - peer count and channel count");
  console.log("  - pending channel count");
  console.log("  - last event age");
  console.log("  - RPC latency");
  console.log("  - recent payment failure rate");
  console.log("  - readiness label and operator action");
}

function main() {
  const views = sampleNodes.map(evaluateNode);
  printHealthViews(views);
  printDashboardFields();

  const alpha = views.find((view) => view.nodeId === "fiber-node-alpha");
  const beta = views.find((view) => view.nodeId === "fiber-node-beta");
  const gamma = views.find((view) => view.nodeId === "fiber-node-gamma");

  assert(alpha?.level === "healthy", "Healthy node should remain healthy");
  assert(beta?.level === "degraded", "Low peer count and slow RPC should degrade beta");
  assert(gamma?.level === "critical", "Offline node should be critical");
  assert(gamma?.readiness === "offline", "Offline node should not be payment-ready");
  assert(views.every((view) => view.source), "Every health view should expose its data source");

  printSection("3. Week 8 invariant (node health)");
  console.log("  - A Fiber dashboard should make node readiness explicit.");
  console.log("  - Every degraded state should include a reason and an operator action.");
  console.log("  - Mocked, cached, and live data must be labeled differently.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("30-fiber-node-health-model failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
