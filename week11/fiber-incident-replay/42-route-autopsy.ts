// Lesson 42 - Route Autopsy
//
// A Fiber route autopsy preserves what the node exposed: ordered nodes, channel
// edges, forward amounts, receiver amount, fee, retry count, and uncertainty
// about the exact failed hop.

type RouteHop = {
  fromNode: string;
  toNode: string;
  channelId: string;
  forwardAmountShannons: bigint;
};

type AttemptedRoute = {
  paymentHash: string;
  hops: RouteHop[];
  receiverAmountShannons: bigint;
  feeShannons: bigint;
  retryCount: number;
  failedHopIndex?: number;
};

type RouteAutopsy = {
  orderedNodes: string[];
  channelEdges: string[];
  totalForwardedShannons: bigint;
  receiverAmountShannons: bigint;
  feeShannons: bigint;
  retryCount: number;
  failedHopKnown: boolean;
  limitation: string;
};

const attemptedRoute: AttemptedRoute = {
  paymentHash: "0xfailure_during_outage",
  hops: [
    {
      fromNode: "alpha",
      toNode: "beta",
      channelId: "alpha-beta",
      forwardAmountShannons: 100_100_000n,
    },
    {
      fromNode: "beta",
      toNode: "gamma",
      channelId: "beta-gamma",
      forwardAmountShannons: 100_000_000n,
    },
  ],
  receiverAmountShannons: 100_000_000n,
  feeShannons: 100_000n,
  retryCount: 1,
};

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function autopsy(route: AttemptedRoute): RouteAutopsy {
  const orderedNodes = route.hops.reduce<string[]>((nodes, hop, index) => {
    if (index === 0) nodes.push(hop.fromNode);
    nodes.push(hop.toNode);
    return nodes;
  }, []);

  return {
    orderedNodes,
    channelEdges: route.hops.map((hop) => hop.channelId),
    totalForwardedShannons: route.hops.reduce((sum, hop) => sum + hop.forwardAmountShannons, 0n),
    receiverAmountShannons: route.receiverAmountShannons,
    feeShannons: route.feeShannons,
    retryCount: route.retryCount,
    failedHopKnown: typeof route.failedHopIndex === "number",
    limitation:
      typeof route.failedHopIndex === "number"
        ? "Fiber exposed a failed-hop index for this attempt"
        : "Fiber exposed the attempted route, but not the exact failed hop",
  };
}

function printAutopsy(result: RouteAutopsy) {
  printSection("1. Route autopsy");
  console.log(`nodes:       ${result.orderedNodes.join(" -> ")}`);
  console.log(`channels:    ${result.channelEdges.join(" -> ")}`);
  console.log(`receiver:    ${result.receiverAmountShannons}`);
  console.log(`fee:         ${result.feeShannons}`);
  console.log(`retry count: ${result.retryCount}`);

  printSection("2. Failure attribution");
  console.log(`failed hop known: ${result.failedHopKnown}`);
  console.log(`limit:            ${result.limitation}`);
}

function main() {
  const result = autopsy(attemptedRoute);
  printAutopsy(result);

  assert(result.orderedNodes.join(">") === "alpha>beta>gamma", "Autopsy should preserve ordered route nodes");
  assert(result.channelEdges.length === 2, "Autopsy should preserve channel edges");
  assert(result.receiverAmountShannons === 100_000_000n, "Receiver amount should remain explicit");
  assert(result.feeShannons === 100_000n, "Route fee should remain explicit");
  assert(!result.failedHopKnown, "Failed hop should remain unknown when Fiber does not expose it");
  assert(result.limitation.includes("not the exact failed hop"), "Autopsy should state the attribution limit");

  printSection("3. Week 11 invariant (route autopsy)");
  console.log("  - Attempted route evidence is valuable without pretending to know the failed hop.");
  console.log("  - Node order, channel edges, amount, fee, and retry count should stay copyable and inspectable.");
  console.log("  - A route autopsy should visualize Fiber evidence, not invent missing failure attribution.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("42-route-autopsy failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
