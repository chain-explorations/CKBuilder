// Lesson 33 - Source-Backed Observation Model
//
// Week 9 starts the build chapter. FiberOps is no longer a mock-first idea:
// every dashboard claim needs source evidence, and every missing source needs a
// visible state instead of a replacement row.

type SourceStatus = "available" | "unavailable" | "not-configured" | "warning" | "source-gap";

type EvidenceSource =
  | "fiber-rpc"
  | "ckb-rpc"
  | "public-routing"
  | "fiber-metrics"
  | "fiber-websocket"
  | "fiber-logs"
  | "cch-orders"
  | "local-store"
  | "security-posture";

type Observation = {
  source: EvidenceSource;
  status: SourceStatus;
  claim: string;
  evidence: string;
  nextAction: string;
  canBackDashboardClaim: boolean;
};

type RawSourceProbe = {
  source: EvidenceSource;
  configured: boolean;
  reachable: boolean;
  required: boolean;
  optionalWarning: boolean;
  evidence?: string;
  missingReason?: string;
};

const sourceProbes: RawSourceProbe[] = [
  {
    source: "fiber-rpc",
    configured: true,
    reachable: true,
    required: true,
    optionalWarning: false,
    evidence: "node_info, list_channels, list_peers, list_payments, graph_nodes, and graph_channels returned real rows",
  },
  {
    source: "ckb-rpc",
    configured: true,
    reachable: true,
    required: true,
    optionalWarning: false,
    evidence: "get_tip_header succeeded and channel funding checks can use get_transaction",
  },
  {
    source: "public-routing",
    configured: true,
    reachable: true,
    required: false,
    optionalWarning: false,
    evidence: "public testnet topology can fill routing context when local graph rows are empty",
  },
  {
    source: "fiber-metrics",
    configured: false,
    reachable: false,
    required: true,
    optionalWarning: false,
    missingReason: "FIBEROPS_FIBER_METRICS_URL is empty",
  },
  {
    source: "fiber-websocket",
    configured: false,
    reachable: false,
    required: true,
    optionalWarning: false,
    missingReason: "FIBEROPS_FIBER_WS_URL is empty, so polling is the honest mode",
  },
  {
    source: "fiber-logs",
    configured: false,
    reachable: false,
    required: true,
    optionalWarning: false,
    missingReason: "FIBEROPS_FIBER_LOG_PATH is empty",
  },
  {
    source: "cch-orders",
    configured: true,
    reachable: false,
    required: false,
    optionalWarning: true,
    missingReason: "get_cch_order returned method not found on the default public endpoint",
  },
  {
    source: "local-store",
    configured: true,
    reachable: true,
    required: true,
    optionalWarning: false,
    evidence: "latest real Fiber observation is persisted in local SQLite",
  },
  {
    source: "security-posture",
    configured: true,
    reachable: false,
    required: true,
    optionalWarning: false,
    missingReason: "public Fiber RPC is reachable without a read-only Biscuit token",
  },
];

const statusVocabulary: Record<SourceStatus, string> = {
  available: "a source returned real evidence that can back a dashboard claim",
  unavailable: "a configured source failed or timed out, so dependent data stays empty",
  "not-configured": "an optional source has no endpoint, path, or token configured",
  warning: "an optional or node-build-dependent source returned limited evidence",
  "source-gap": "a required proof source is absent, unsafe, or unavailable for the promised environment",
};

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function classifyProbe(probe: RawSourceProbe): Observation {
  if (probe.configured && probe.reachable) {
    return {
      source: probe.source,
      status: "available",
      claim: `${probe.source} can back live FiberOps claims`,
      evidence: probe.evidence ?? "source returned real evidence",
      nextAction: "keep collecting this source and retain its evidence with rendered rows",
      canBackDashboardClaim: true,
    };
  }

  if (probe.required) {
    return {
      source: probe.source,
      status: "source-gap",
      claim: `${probe.source} is required for full operator evidence`,
      evidence: probe.missingReason ?? "required source is missing or unavailable",
      nextAction: "wire an operator-controlled source or keep the dashboard gap visible",
      canBackDashboardClaim: false,
    };
  }

  if (!probe.configured) {
    return {
      source: probe.source,
      status: "not-configured",
      claim: `${probe.source} has no configured endpoint or path`,
      evidence: probe.missingReason ?? "optional source is not configured",
      nextAction: "leave dependent rows empty until an explicit source is configured",
      canBackDashboardClaim: false,
    };
  }

  if (probe.optionalWarning) {
    return {
      source: probe.source,
      status: "warning",
      claim: `${probe.source} is optional in the default environment`,
      evidence: probe.missingReason ?? "optional source returned limited evidence",
      nextAction: "make this required only when the environment promises CCH coverage",
      canBackDashboardClaim: false,
    };
  }

  return {
    source: probe.source,
    status: "unavailable",
    claim: `${probe.source} is configured but unavailable`,
    evidence: probe.missingReason ?? "source failed the read-only collection check",
    nextAction: "show the source error and avoid replacement data",
    canBackDashboardClaim: false,
  };
}

function summarizeStatus(observations: Observation[]) {
  return observations.reduce<Record<SourceStatus, number>>(
    (counts, observation) => {
      counts[observation.status] += 1;
      return counts;
    },
    {
      available: 0,
      unavailable: 0,
      "not-configured": 0,
      warning: 0,
      "source-gap": 0,
    },
  );
}

function printObservations(observations: Observation[]) {
  printSection("2. Source-backed observation rows");
  for (const observation of observations) {
    console.log(`${observation.source}: ${observation.status}`);
    console.log(`  claim:  ${observation.claim}`);
    console.log(`  proof:  ${observation.evidence}`);
    console.log(`  action: ${observation.nextAction}`);
  }
}

function main() {
  const observations = sourceProbes.map(classifyProbe);
  const counts = summarizeStatus(observations);

  printSection("1. Source status vocabulary");
  for (const [status, meaning] of Object.entries(statusVocabulary)) {
    console.log(`${status}: ${meaning}`);
  }

  printObservations(observations);

  printSection("3. Status summary");
  for (const [status, count] of Object.entries(counts)) {
    console.log(`${status}: ${count}`);
  }

  assert(Object.keys(statusVocabulary).length === 5, "The model should define all five source states");
  assert(counts.available === 4, "Fiber RPC, CKB RPC, public routing, and local store should be available in the default model");
  assert(counts["source-gap"] === 4, "Required missing sources should stay visible as source gaps");
  assert(counts.warning === 1, "CCH should be a warning unless the environment requires CCH orders");
  assert(observations.every((observation) => observation.evidence.length > 0), "Every source state needs evidence text");
  assert(
    observations.filter((observation) => observation.canBackDashboardClaim).every((observation) => observation.status === "available"),
    "Only available sources can back confident dashboard claims",
  );

  printSection("4. Week 9 invariant (observation model)");
  console.log("  - Available data, unavailable data, missing configuration, warnings, and source gaps are different states.");
  console.log("  - A source gap is still product truth; it should not be hidden behind replacement rows.");
  console.log("  - FiberOps claims are credible only when the source state travels with the claim.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("33-source-backed-observation-model failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
