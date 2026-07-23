// Lesson 43 - Funding And Peer Correlation
//
// Incident replay becomes more useful when the failed route is correlated with
// local peer state and CKB funding outpoint evidence for each channel edge.

type SourceStatus = "available" | "unavailable" | "not-configured";

type ChannelEdge = {
  channelId: string;
  peerId: string;
  fundingOutpoint: string;
  ready: boolean;
};

type PeerState = {
  peerId: string;
  connected: boolean;
};

type FundingState = {
  outpoint: string;
  ckbStatus: SourceStatus;
};

type CorrelatedEdge = {
  channelId: string;
  ready: boolean;
  peerConnected: boolean;
  ckbFundingStatus: SourceStatus;
  evidence: string[];
  risk: "clear" | "warning" | "blocked";
};

const routeEdges: ChannelEdge[] = [
  {
    channelId: "alpha-beta",
    peerId: "beta",
    fundingOutpoint: "0xalpha_beta_funding:0x0",
    ready: true,
  },
  {
    channelId: "beta-gamma",
    peerId: "gamma",
    fundingOutpoint: "0xbeta_gamma_funding:0x0",
    ready: true,
  },
];

const peers: PeerState[] = [
  { peerId: "beta", connected: true },
  { peerId: "gamma", connected: false },
];

const funding: FundingState[] = [
  { outpoint: "0xalpha_beta_funding:0x0", ckbStatus: "available" },
  { outpoint: "0xbeta_gamma_funding:0x0", ckbStatus: "available" },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function correlate(edges: ChannelEdge[]): CorrelatedEdge[] {
  return edges.map((edge) => {
    const peer = peers.find((item) => item.peerId === edge.peerId);
    const fundingState = funding.find((item) => item.outpoint === edge.fundingOutpoint);
    const peerConnected = Boolean(peer?.connected);
    const ckbFundingStatus = fundingState?.ckbStatus ?? "unavailable";
    const risk: CorrelatedEdge["risk"] = !edge.ready || !peerConnected ? "blocked" : ckbFundingStatus === "available" ? "clear" : "warning";

    return {
      channelId: edge.channelId,
      ready: edge.ready,
      peerConnected,
      ckbFundingStatus,
      risk,
      evidence: [
        `fiber-channel:${edge.channelId}`,
        `fiber-peer:${edge.peerId}:${peerConnected ? "connected" : "not-connected"}`,
        `ckb-funding:${edge.fundingOutpoint}:${ckbFundingStatus}`,
      ],
    };
  });
}

function printCorrelation(rows: CorrelatedEdge[]) {
  printSection("1. Route edge correlation");
  for (const row of rows) {
    console.log(`${row.channelId}: ${row.risk}`);
    console.log(`  ready: ${row.ready}`);
    console.log(`  peer connected: ${row.peerConnected}`);
    console.log(`  CKB funding: ${row.ckbFundingStatus}`);
    console.log(`  evidence: ${row.evidence.join(", ")}`);
  }
}

function main() {
  const rows = correlate(routeEdges);
  printCorrelation(rows);

  const blocked = rows.find((row) => row.risk === "blocked");

  assert(rows.length === routeEdges.length, "Each route edge should be correlated");
  assert(rows.every((row) => row.evidence.some((item) => item.startsWith("ckb-funding:"))), "Every edge should carry CKB funding evidence");
  assert(blocked?.channelId === "beta-gamma", "Disconnected gamma peer should block the second route edge");
  assert(blocked?.ckbFundingStatus === "available", "Peer failure and CKB funding status should remain separate");
  assert(rows[0].risk === "clear", "First route edge should be clear");

  printSection("2. Week 11 invariant (correlation)");
  console.log("  - Route replay should correlate Fiber channel edges with peer state and CKB funding outpoints.");
  console.log("  - CKB funding availability does not prove peer reachability.");
  console.log("  - A blocked peer edge should stay distinct from a funding lookup failure.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("43-funding-and-peer-correlation failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
