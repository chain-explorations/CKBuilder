// Lesson 37 - Reef Fiber Object Model
//
// Week 10 was mostly building. The technical move was turning Fiber RPC reads
// into distinct operational objects instead of flattening everything into a
// generic dashboard row.

type FiberMethod =
  | "node_info"
  | "list_peers"
  | "list_channels"
  | "list_payments"
  | "get_payment"
  | "parse_invoice"
  | "build_router"
  | "graph_nodes"
  | "graph_channels"
  | "get_cch_order";

type FiberObject =
  | "node"
  | "peer"
  | "channel"
  | "payment"
  | "invoice"
  | "candidate route"
  | "routing node"
  | "routing channel"
  | "cch order";

type ReadSurface = {
  method: FiberMethod;
  object: FiberObject;
  proves: string;
  doesNotProve: string;
  requiredForPaymentDiagnosis: boolean;
};

const surfaces: ReadSurface[] = [
  {
    method: "node_info",
    object: "node",
    proves: "which FNN node and release family Reef is reading",
    doesNotProve: "that payments can leave the node",
    requiredForPaymentDiagnosis: true,
  },
  {
    method: "list_peers",
    object: "peer",
    proves: "which peers are currently connected to the local node",
    doesNotProve: "that remote peers have usable private liquidity",
    requiredForPaymentDiagnosis: true,
  },
  {
    method: "list_channels",
    object: "channel",
    proves: "local channel lifecycle, asset, counterparty, readiness, and funding outpoint evidence",
    doesNotProve: "that every downstream route hop can forward the payment",
    requiredForPaymentDiagnosis: true,
  },
  {
    method: "list_payments",
    object: "payment",
    proves: "retained payment status, amount, hash, and failure text when Fiber stores it",
    doesNotProve: "failed-hop attribution unless the node exposes structured attempt data",
    requiredForPaymentDiagnosis: true,
  },
  {
    method: "build_router",
    object: "candidate route",
    proves: "whether Fiber can construct a candidate route for a bounded request",
    doesNotProve: "reserved liquidity or guaranteed payment success",
    requiredForPaymentDiagnosis: false,
  },
  {
    method: "graph_channels",
    object: "routing channel",
    proves: "local routing topology and policy context",
    doesNotProve: "private liquidity or current remote forwarding willingness",
    requiredForPaymentDiagnosis: true,
  },
  {
    method: "get_cch_order",
    object: "cch order",
    proves: "CCH order state only when the connected FNN build exposes that read method",
    doesNotProve: "generic Fiber payment readiness",
    requiredForPaymentDiagnosis: false,
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function requiredObjects(items: ReadSurface[]): FiberObject[] {
  return items.filter((item) => item.requiredForPaymentDiagnosis).map((item) => item.object);
}

function printSurfaces(items: ReadSurface[]) {
  printSection("1. Fiber read surfaces");
  for (const item of items) {
    console.log(`${item.method} -> ${item.object}`);
    console.log(`  proves:       ${item.proves}`);
    console.log(`  does not:     ${item.doesNotProve}`);
    console.log(`  diagnosis:    ${item.requiredForPaymentDiagnosis ? "core" : "optional"}`);
  }

  printSection("2. Core diagnosis objects");
  console.log(requiredObjects(items).join(", "));
}

function main() {
  printSurfaces(surfaces);

  const core = requiredObjects(surfaces);

  assert(core.includes("payment"), "Payment diagnosis needs retained payment rows");
  assert(core.includes("channel"), "Payment diagnosis needs local channel evidence");
  assert(core.includes("peer"), "Payment diagnosis needs peer connectivity evidence");
  assert(core.includes("routing channel"), "Payment diagnosis needs route context");
  assert(!core.includes("cch order"), "CCH order evidence should not be required for generic payment diagnosis");
  assert(surfaces.every((surface) => surface.doesNotProve.length > 0), "Every source needs a limit");

  printSection("3. Week 10 invariant (Fiber objects)");
  console.log("  - Reef keeps Fiber node, peer, channel, payment, route, graph, and CCH objects distinct.");
  console.log("  - A read method proves only the object it actually returns.");
  console.log("  - Optional Fiber capabilities improve coverage without becoming fake required evidence.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("37-reef-fiber-object-model failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
