// Lesson 29 - Learning to Hackathon Brief
//
// Week 8 turns seven weeks of CKB learning into a concrete Fiber hackathon
// direction. The goal is not to start the final project yet. The goal is to
// make the learning operational enough that the build phase has a clear target.

type LearningThread = {
  week: string;
  idea: string;
  habit: string;
  fiberConnection: string;
};

type HackathonBrief = {
  event: string;
  mission: string;
  constraint: string;
  selectedLane: string;
  projectName: string;
  projectPromise: string;
  audience: string[];
  learningThreads: LearningThread[];
};

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const learningThreads: LearningThread[] = [
  {
    week: "Week 1",
    idea: "cells make state explicit",
    habit: "name the object before naming the app",
    fiberConnection: "a dashboard should expose the actual node, channel, route, and payment objects operators act on",
  },
  {
    week: "Week 2",
    idea: "scripts validate transitions",
    habit: "separate who can act from what state change is valid",
    fiberConnection: "alerts should distinguish operator action, channel state, and payment failure causes",
  },
  {
    week: "Week 3",
    idea: "assets live in first-class cells",
    habit: "track asset identity instead of trusting labels",
    fiberConnection: "multi-asset Fiber monitoring must show capacity by asset, not just a generic balance",
  },
  {
    week: "Week 4",
    idea: "trust is an infrastructure choice",
    habit: "mark the read path and its trust cost",
    fiberConnection: "FiberOps should say whether data came from live node RPC, cached state, or sample fixtures",
  },
  {
    week: "Week 5",
    idea: "production makes primitives expensive",
    habit: "turn risk into operations and alerts",
    fiberConnection: "node downtime, weak peers, channel imbalance, and repeated payment failure are production risks",
  },
  {
    week: "Week 6",
    idea: "apps are cell graphs",
    habit: "draw the graph before building the UI",
    fiberConnection: "Fiber infrastructure needs a graph of node, peer, channel, route, invoice, and payment attempts",
  },
  {
    week: "Week 7",
    idea: "the app is the transaction pipeline",
    habit: "preview, verify, and explain every action",
    fiberConnection: "operator tools should explain why a route, channel, or payment is healthy, degraded, or blocked",
  },
];

function buildBrief(): HackathonBrief {
  return {
    event: "Gone in 60ms: Fiber Network Infrastructure Hackathon",
    mission: "build reusable infrastructure that makes Fiber easier to use, integrate, operate, or productise",
    constraint: "infrastructure only; not a consumer product built on top of Fiber",
    selectedLane: "Node, Routing, Cross-chain, and Diagnostics Infrastructure",
    projectName: "FiberOps Dashboard",
    projectPromise: "make Fiber node health, channel state, routing confidence, and payment failures visible enough for operators to act",
    audience: ["Fiber node operators", "wallet teams", "payment infrastructure builders", "hackathon reviewers"],
    learningThreads,
  };
}

function printBrief(brief: HackathonBrief) {
  printSection("1. Hackathon fit");
  console.log(`event:      ${brief.event}`);
  console.log(`mission:    ${brief.mission}`);
  console.log(`constraint: ${brief.constraint}`);
  console.log(`lane:       ${brief.selectedLane}`);
  console.log(`project:    ${brief.projectName}`);
  console.log(`promise:    ${brief.projectPromise}`);
}

function printLearningMap(threads: LearningThread[]) {
  printSection("2. Seven-week learning map");
  for (const thread of threads) {
    console.log(`${thread.week}: ${thread.idea}`);
    console.log(`  habit: ${thread.habit}`);
    console.log(`  Fiber: ${thread.fiberConnection}`);
  }
}

function printProjectBoundary(brief: HackathonBrief) {
  printSection("3. Project boundary");
  console.log("In scope");
  console.log("  - node health overview");
  console.log("  - peer and channel visibility");
  console.log("  - routing and payment-failure diagnostics");
  console.log("  - alert rules and operator actions");
  console.log("  - explicit mocked/live data boundary for the demo");
  console.log("");
  console.log("Out of scope");
  console.log("  - consumer wallet product");
  console.log("  - merchant checkout app");
  console.log("  - custodial liquidity service");
  console.log("  - production alert delivery integrations before the MVP is proven");

  assert(brief.constraint.includes("infrastructure"), "Brief must keep the hackathon infrastructure constraint visible");
  assert(brief.selectedLane.includes("Diagnostics"), "Brief should target the diagnostics lane");
  assert(brief.audience.includes("Fiber node operators"), "Operators should be a primary audience");
  assert(brief.learningThreads.length === 7, "Brief should account for all seven learning weeks");
}

function main() {
  const brief = buildBrief();
  printBrief(brief);
  printLearningMap(brief.learningThreads);
  printProjectBoundary(brief);
  printSection("4. Week 8 invariant (brief)");
  console.log("  - The hackathon project should be infrastructure, not a consumer product.");
  console.log("  - The seven-week CKB learning arc should show up in the project boundary.");
  console.log("  - FiberOps is useful only if it makes hidden network state actionable.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("29-learning-to-hackathon-brief failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
