// Lesson 32 - Build and Submission Readiness
//
// The last learning-phase exercise turns FiberOps into a practical hackathon
// scope: what ships in the MVP, what can be mocked honestly, what proves value,
// and what must be cut if time gets tight.

type ScopeItem = {
  name: string;
  priority: "mvp" | "stretch" | "cut";
  reason: string;
};

type DataBoundary = {
  signal: string;
  mvpSource: "mock" | "live Fiber RPC" | "manual fixture";
  liveUpgradePath: string;
};

type DemoStep = {
  step: number;
  screen: string;
  proof: string;
};

type SubmissionReadiness = {
  projectName: string;
  category: string;
  mvp: ScopeItem[];
  stretch: ScopeItem[];
  cuts: ScopeItem[];
  dataBoundaries: DataBoundary[];
  demoSteps: DemoStep[];
  risks: string[];
};

const scope: ScopeItem[] = [
  {
    name: "node health overview",
    priority: "mvp",
    reason: "shows whether a Fiber node is ready, limited, or offline",
  },
  {
    name: "peer and channel table",
    priority: "mvp",
    reason: "makes network relationships and channel state visible",
  },
  {
    name: "routing diagnostics panel",
    priority: "mvp",
    reason: "turns payment failures into actionable operator explanations",
  },
  {
    name: "severity-based alerts",
    priority: "mvp",
    reason: "proves the dashboard can monitor instead of only display",
  },
  {
    name: "live Fiber RPC adapter",
    priority: "stretch",
    reason: "valuable if the local Fiber node setup is stable during the build window",
  },
  {
    name: "historical metrics charts",
    priority: "stretch",
    reason: "useful after the core health model is reliable",
  },
  {
    name: "Slack or Telegram alert delivery",
    priority: "stretch",
    reason: "nice operational polish but not required to prove infrastructure value",
  },
  {
    name: "consumer payment app",
    priority: "cut",
    reason: "the hackathon is infrastructure-focused, not product-focused",
  },
  {
    name: "custodial liquidity service",
    priority: "cut",
    reason: "too much risk and surface area for the Week 8 transition scope",
  },
];

const dataBoundaries: DataBoundary[] = [
  {
    signal: "node online state",
    mvpSource: "manual fixture",
    liveUpgradePath: "replace fixture loader with Fiber node status RPC once local node access is stable",
  },
  {
    signal: "peer count",
    mvpSource: "mock",
    liveUpgradePath: "map Fiber peer list responses into the dashboard health model",
  },
  {
    signal: "channel balances",
    mvpSource: "mock",
    liveUpgradePath: "read channel snapshots from Fiber and normalize inbound/outbound capacity per asset",
  },
  {
    signal: "payment failure reason",
    mvpSource: "mock",
    liveUpgradePath: "capture failed payment responses and map error codes into diagnosis categories",
  },
];

const demoSteps: DemoStep[] = [
  {
    step: 1,
    screen: "overview",
    proof: "show one healthy, one degraded, and one offline Fiber node state",
  },
  {
    step: 2,
    screen: "channels",
    proof: "show directional capacity and a channel that cannot route because outbound liquidity is low",
  },
  {
    step: 3,
    screen: "diagnostics",
    proof: "select a failed payment and show cause, retry hint, and affected channel",
  },
  {
    step: 4,
    screen: "alerts",
    proof: "show severity rules for offline node, stale events, weak routes, and asset mismatch",
  },
  {
    step: 5,
    screen: "submission",
    proof: "state clearly which data is mocked and where live Fiber RPC integration plugs in",
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function buildReadiness(): SubmissionReadiness {
  return {
    projectName: "FiberOps Dashboard",
    category: "Node, Routing, Cross-chain, and Diagnostics Infrastructure",
    mvp: scope.filter((item) => item.priority === "mvp"),
    stretch: scope.filter((item) => item.priority === "stretch"),
    cuts: scope.filter((item) => item.priority === "cut"),
    dataBoundaries,
    demoSteps,
    risks: [
      "live Fiber node setup may consume too much build time",
      "raw node data may not map cleanly to operator-facing health without normalization",
      "payment errors can become vague unless the dashboard owns a small diagnosis taxonomy",
      "the demo can drift into a consumer app unless the infrastructure boundary stays explicit",
    ],
  };
}

function printScope(readiness: SubmissionReadiness) {
  printSection("1. MVP scope");
  for (const item of readiness.mvp) {
    console.log(`${item.name}: ${item.reason}`);
  }

  printSection("2. Stretch and cuts");
  console.log("Stretch");
  for (const item of readiness.stretch) console.log(`  - ${item.name}: ${item.reason}`);
  console.log("Cuts");
  for (const item of readiness.cuts) console.log(`  - ${item.name}: ${item.reason}`);
}

function printDataBoundaries(readiness: SubmissionReadiness) {
  printSection("3. Mocked vs live boundary");
  for (const boundary of readiness.dataBoundaries) {
    console.log(`${boundary.signal}`);
    console.log(`  MVP source: ${boundary.mvpSource}`);
    console.log(`  live path:  ${boundary.liveUpgradePath}`);
  }
}

function printDemoPlan(readiness: SubmissionReadiness) {
  printSection("4. Demo script");
  for (const step of readiness.demoSteps) {
    console.log(`${step.step}. ${step.screen}: ${step.proof}`);
  }

  printSection("5. Risk checklist");
  for (const risk of readiness.risks) console.log(`  - ${risk}`);
}

function main() {
  const readiness = buildReadiness();
  printScope(readiness);
  printDataBoundaries(readiness);
  printDemoPlan(readiness);

  assert(readiness.mvp.length === 4, "MVP should stay small enough for hackathon execution");
  assert(readiness.cuts.some((item) => item.name.includes("consumer")), "Consumer product scope should be cut");
  assert(readiness.dataBoundaries.every((item) => item.liveUpgradePath.length > 0), "Every mocked signal needs a live upgrade path");
  assert(readiness.demoSteps.length === 5, "Demo script should be concrete");
  assert(readiness.category.includes("Diagnostics"), "Submission should stay in the diagnostics category");

  printSection("6. Week 8 invariant (readiness)");
  console.log("  - A hackathon scope is credible when the MVP, stretch goals, and cuts are explicit.");
  console.log("  - Mocked data is acceptable only when the live integration boundary is honest.");
  console.log("  - The demo should prove infrastructure value before adding product polish.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("32-build-submission-readiness failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
