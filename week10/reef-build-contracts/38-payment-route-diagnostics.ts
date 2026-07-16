// Lesson 38 - Payment Route Diagnostics
//
// A failed Fiber payment is useful only when Reef can connect the payment row
// back to attempted route, local channels, connected peers, asset support, and
// graph freshness.

type Asset = "CKB" | "RGBPP-USDT";
type RouteConfidence = "high" | "medium" | "low";

type ChannelEvidence = {
  channelId: string;
  peerId: string;
  asset: Asset;
  ready: boolean;
  outboundShannons: bigint;
  fundingOutpoint: string;
};

type PeerEvidence = {
  peerId: string;
  connected: boolean;
};

type PaymentEvidence = {
  paymentHash: string;
  asset: Asset;
  amountShannons: bigint;
  status: "success" | "failed";
  errorText: string;
  attemptedRoute: string[];
  structuredFailureCode?: string;
};

type RouteDiagnosis = {
  paymentHash: string;
  category: "route_unavailable" | "insufficient_outbound" | "peer_unavailable" | "asset_mismatch" | "unknown";
  confidence: RouteConfidence;
  evidence: string[];
  limitation: string;
};

const channels: ChannelEvidence[] = [
  {
    channelId: "alpha-beta",
    peerId: "beta",
    asset: "CKB",
    ready: true,
    outboundShannons: 150_000_000n,
    fundingOutpoint: "0xckb_alpha_beta:0x0",
  },
  {
    channelId: "beta-gamma",
    peerId: "gamma",
    asset: "CKB",
    ready: true,
    outboundShannons: 80_000_000n,
    fundingOutpoint: "0xckb_beta_gamma:0x0",
  },
];

const peers: PeerEvidence[] = [
  { peerId: "beta", connected: true },
  { peerId: "gamma", connected: false },
];

const failedPayment: PaymentEvidence = {
  paymentHash: "0xreef_failed_payment",
  asset: "CKB",
  amountShannons: 100_000_000n,
  status: "failed",
  errorText: "no path found",
  attemptedRoute: ["alpha-beta", "beta-gamma"],
};

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function channelById(channelId: string): ChannelEvidence | undefined {
  return channels.find((channel) => channel.channelId === channelId);
}

function peerById(peerId: string): PeerEvidence | undefined {
  return peers.find((peer) => peer.peerId === peerId);
}

function diagnose(payment: PaymentEvidence): RouteDiagnosis {
  const routeChannels = payment.attemptedRoute.map(channelById).filter((channel): channel is ChannelEvidence => Boolean(channel));
  const evidence: string[] = [`payment:${payment.paymentHash}`, `error:${payment.errorText}`];

  for (const channel of routeChannels) {
    evidence.push(`channel:${channel.channelId}`);
    evidence.push(`funding:${channel.fundingOutpoint}`);
  }

  const assetMismatch = routeChannels.some((channel) => channel.asset !== payment.asset);
  if (assetMismatch) {
    return {
      paymentHash: payment.paymentHash,
      category: "asset_mismatch",
      confidence: "high",
      evidence,
      limitation: "route asset support is local evidence only; downstream private liquidity is still unknown",
    };
  }

  const firstHop = routeChannels[0];
  if (firstHop && firstHop.outboundShannons < payment.amountShannons) {
    return {
      paymentHash: payment.paymentHash,
      category: "insufficient_outbound",
      confidence: "medium",
      evidence,
      limitation: "local outbound shortage is observable, but it may not be the only failed route condition",
    };
  }

  const missingPeer = routeChannels.find((channel) => !peerById(channel.peerId)?.connected);
  if (missingPeer) {
    evidence.push(`peer:${missingPeer.peerId}:not-connected`);
    return {
      paymentHash: payment.paymentHash,
      category: "peer_unavailable",
      confidence: payment.structuredFailureCode ? "high" : "low",
      evidence,
      limitation: "the peer is not connected locally, but Fiber did not expose structured failed-hop attribution",
    };
  }

  return {
    paymentHash: payment.paymentHash,
    category: payment.errorText.includes("path") ? "route_unavailable" : "unknown",
    confidence: "low",
    evidence,
    limitation: "public route shape cannot prove private liquidity or exact failed hop",
  };
}

function printDiagnosis(diagnosis: RouteDiagnosis) {
  printSection("1. Route diagnosis");
  console.log(`payment:    ${diagnosis.paymentHash}`);
  console.log(`category:   ${diagnosis.category}`);
  console.log(`confidence: ${diagnosis.confidence}`);
  console.log(`limit:      ${diagnosis.limitation}`);

  printSection("2. Evidence IDs");
  for (const item of diagnosis.evidence) console.log(`  - ${item}`);
}

function main() {
  const diagnosis = diagnose(failedPayment);
  printDiagnosis(diagnosis);

  assert(diagnosis.category === "peer_unavailable", "Disconnected route peer should drive the diagnosis");
  assert(diagnosis.confidence === "low", "Missing structured failed-hop data should keep confidence low");
  assert(diagnosis.evidence.includes("funding:0xckb_alpha_beta:0x0"), "Route diagnosis should preserve funding outpoint evidence");
  assert(diagnosis.evidence.includes("peer:gamma:not-connected"), "Route diagnosis should name missing peer evidence");
  assert(diagnosis.limitation.includes("failed-hop"), "Diagnosis should state the failed-hop limit");

  printSection("3. Week 10 invariant (route diagnostics)");
  console.log("  - A Fiber payment failure should be tied back to route, channel, peer, asset, and funding evidence.");
  console.log("  - Route shape is useful, but it is not proof of private liquidity or failed-hop cause.");
  console.log("  - Confidence should fall when Fiber exposes only error text and not structured failure attribution.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("38-payment-route-diagnostics failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
