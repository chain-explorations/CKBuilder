// Lesson 48 - Watchtower And Dispute Boundary
//
// Watchtower and dispute posture are important, but they are source-backed only
// when a node, log, metric, or future API exposes real evidence. Missing
// watchtower data means unknown, not safe.

type WatchtowerSource = "fiber-rpc" | "fiber-log" | "prometheus" | "future-api";
type Coverage = "covered" | "partial" | "unknown";

type WatchtowerEvidence = {
  source: WatchtowerSource;
  available: boolean;
  signal: string;
};

type DisputePosture = {
  channelId: string;
  coverage: Coverage;
  canClaimProtected: boolean;
  canClaimDisputeObserved: boolean;
  limits: string[];
};

const evidence: WatchtowerEvidence[] = [
  {
    source: "fiber-log",
    available: true,
    signal: "log tail contains channel close observation",
  },
  {
    source: "prometheus",
    available: false,
    signal: "no watchtower metric endpoint configured",
  },
  {
    source: "future-api",
    available: false,
    signal: "no stable read API exposes watchtower state",
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function evaluateDisputePosture(channelId: string, rows: WatchtowerEvidence[]): DisputePosture {
  const available = rows.filter((row) => row.available);
  const unavailable = rows.filter((row) => !row.available);
  const hasDisputeSignal = available.some((row) => row.signal.includes("dispute"));

  const coverage: Coverage =
    available.length === 0 ? "unknown" : unavailable.length === 0 ? "covered" : "partial";

  return {
    channelId,
    coverage,
    canClaimProtected: coverage === "covered" && available.some((row) => row.signal.includes("watchtower")),
    canClaimDisputeObserved: hasDisputeSignal,
    limits: unavailable.map((row) => `${row.source}: ${row.signal}`),
  };
}

function printPosture(posture: DisputePosture) {
  printSection("1. Watchtower/dispute posture");
  console.log(`channel:           ${posture.channelId}`);
  console.log(`coverage:          ${posture.coverage}`);
  console.log(`claim protected:   ${posture.canClaimProtected}`);
  console.log(`claim dispute:     ${posture.canClaimDisputeObserved}`);

  printSection("2. Limits");
  for (const limit of posture.limits) console.log(`  - ${limit}`);
}

function main() {
  const posture = evaluateDisputePosture("alpha-beta", evidence);
  printPosture(posture);

  assert(posture.coverage === "partial", "One source is available but watchtower-specific sources are missing");
  assert(!posture.canClaimProtected, "Partial evidence should not become a protected claim");
  assert(!posture.canClaimDisputeObserved, "Close observation is not the same as dispute observation");
  assert(posture.limits.some((limit) => limit.includes("future-api")), "Missing future read API should stay visible");
  assert(posture.limits.some((limit) => limit.includes("metric")), "Missing metric source should stay visible");

  printSection("3. Week 12 invariant (watchtower/dispute)");
  console.log("  - Watchtower safety is source-backed only when real watchtower evidence exists.");
  console.log("  - A close observation is not automatically a dispute or protection proof.");
  console.log("  - Missing dispute coverage should stay unknown instead of being presented as safe.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("48-watchtower-and-dispute-boundary failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
