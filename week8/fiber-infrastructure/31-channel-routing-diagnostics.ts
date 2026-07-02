// Lesson 31 - Channel Routing Diagnostics
//
// Fiber infrastructure needs more than "payment failed". Operators need to know
// whether the failure looks like liquidity direction, peer health, route quality,
// asset support, or stale state.

type Asset = "CKB" | "RGBPP-USDT";

type ChannelSnapshot = {
  channelId: string;
  peerAlias: string;
  asset: Asset;
  inboundCapacity: bigint;
  outboundCapacity: bigint;
  pendingHtlcs: number;
  lastUpdateAgeSeconds: number;
  peerOnline: boolean;
};

type PaymentAttempt = {
  attemptId: string;
  asset: Asset;
  amount: bigint;
  candidateChannels: string[];
  errorCode: "none" | "insufficient_outbound" | "peer_offline" | "unsupported_asset" | "route_timeout" | "stale_channel";
};

type RouteDiagnosis = {
  attemptId: string;
  routeConfidence: "high" | "medium" | "low";
  primaryCause: string;
  retryHint: string;
  channelsUsed: string[];
};

const channels: ChannelSnapshot[] = [
  {
    channelId: "ch-alpha",
    peerAlias: "alpha",
    asset: "CKB",
    inboundCapacity: 1_200n,
    outboundCapacity: 980n,
    pendingHtlcs: 1,
    lastUpdateAgeSeconds: 15,
    peerOnline: true,
  },
  {
    channelId: "ch-beta",
    peerAlias: "beta",
    asset: "CKB",
    inboundCapacity: 2_100n,
    outboundCapacity: 35n,
    pendingHtlcs: 6,
    lastUpdateAgeSeconds: 80,
    peerOnline: true,
  },
  {
    channelId: "ch-gamma",
    peerAlias: "gamma",
    asset: "RGBPP-USDT",
    inboundCapacity: 700n,
    outboundCapacity: 0n,
    pendingHtlcs: 0,
    lastUpdateAgeSeconds: 1_100,
    peerOnline: false,
  },
];

const attempts: PaymentAttempt[] = [
  {
    attemptId: "pay-001",
    asset: "CKB",
    amount: 250n,
    candidateChannels: ["ch-alpha"],
    errorCode: "none",
  },
  {
    attemptId: "pay-002",
    asset: "CKB",
    amount: 400n,
    candidateChannels: ["ch-beta"],
    errorCode: "insufficient_outbound",
  },
  {
    attemptId: "pay-003",
    asset: "RGBPP-USDT",
    amount: 100n,
    candidateChannels: ["ch-gamma"],
    errorCode: "peer_offline",
  },
  {
    attemptId: "pay-004",
    asset: "RGBPP-USDT",
    amount: 50n,
    candidateChannels: ["ch-alpha"],
    errorCode: "unsupported_asset",
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function findChannel(channelId: string): ChannelSnapshot {
  const channel = channels.find((item) => item.channelId === channelId);
  assert(channel, `Missing channel ${channelId}`);
  return channel;
}

function channelConfidence(channel: ChannelSnapshot, amount: bigint, asset: Asset): RouteDiagnosis["routeConfidence"] {
  if (!channel.peerOnline) return "low";
  if (channel.asset !== asset) return "low";
  if (channel.lastUpdateAgeSeconds > 600) return "low";
  if (channel.outboundCapacity < amount) return "low";
  if (channel.pendingHtlcs >= 5) return "medium";
  return "high";
}

function diagnoseAttempt(attempt: PaymentAttempt): RouteDiagnosis {
  const selectedChannels = attempt.candidateChannels.map(findChannel);
  const confidenceRank = selectedChannels.map((channel) => channelConfidence(channel, attempt.amount, attempt.asset));
  const routeConfidence = confidenceRank.includes("low")
    ? "low"
    : confidenceRank.includes("medium")
      ? "medium"
      : "high";

  if (attempt.errorCode === "none") {
    return {
      attemptId: attempt.attemptId,
      routeConfidence,
      primaryCause: "payment route looks usable",
      retryHint: "no retry needed",
      channelsUsed: attempt.candidateChannels,
    };
  }

  if (attempt.errorCode === "insufficient_outbound") {
    return {
      attemptId: attempt.attemptId,
      routeConfidence: "low",
      primaryCause: "selected channel cannot push enough outbound capacity",
      retryHint: "try another CKB channel or rebalance outbound liquidity",
      channelsUsed: attempt.candidateChannels,
    };
  }

  if (attempt.errorCode === "peer_offline") {
    return {
      attemptId: attempt.attemptId,
      routeConfidence: "low",
      primaryCause: "route depends on an offline peer",
      retryHint: "wait for peer recovery or select a route through an online peer",
      channelsUsed: attempt.candidateChannels,
    };
  }

  if (attempt.errorCode === "unsupported_asset") {
    return {
      attemptId: attempt.attemptId,
      routeConfidence: "low",
      primaryCause: "candidate route does not support the payment asset",
      retryHint: "filter candidate channels by asset before trying the route",
      channelsUsed: attempt.candidateChannels,
    };
  }

  if (attempt.errorCode === "stale_channel") {
    return {
      attemptId: attempt.attemptId,
      routeConfidence: "low",
      primaryCause: "channel state is too old to trust for routing",
      retryHint: "refresh channel state from the Fiber node before retrying",
      channelsUsed: attempt.candidateChannels,
    };
  }

  return {
    attemptId: attempt.attemptId,
    routeConfidence: "medium",
    primaryCause: "route timed out before completion",
    retryHint: "retry with a stricter timeout and an alternate candidate route",
    channelsUsed: attempt.candidateChannels,
  };
}

function printChannelTable() {
  printSection("1. Channel liquidity map");
  for (const channel of channels) {
    console.log(`${channel.channelId} -> ${channel.peerAlias} (${channel.asset})`);
    console.log(`  inbound: ${channel.inboundCapacity}, outbound: ${channel.outboundCapacity}, pending HTLCs: ${channel.pendingHtlcs}`);
    console.log(`  peer online: ${channel.peerOnline}, last update: ${channel.lastUpdateAgeSeconds}s ago`);
  }
}

function printDiagnoses(diagnoses: RouteDiagnosis[]) {
  printSection("2. Payment diagnostics");
  for (const diagnosis of diagnoses) {
    console.log(`${diagnosis.attemptId}: ${diagnosis.routeConfidence}`);
    console.log(`  cause: ${diagnosis.primaryCause}`);
    console.log(`  hint:  ${diagnosis.retryHint}`);
    console.log(`  path:  ${diagnosis.channelsUsed.join(" -> ")}`);
  }
}

function main() {
  printChannelTable();
  const diagnoses = attempts.map(diagnoseAttempt);
  printDiagnoses(diagnoses);

  const successful = diagnoses.find((diagnosis) => diagnosis.attemptId === "pay-001");
  const insufficient = diagnoses.find((diagnosis) => diagnosis.attemptId === "pay-002");
  const offline = diagnoses.find((diagnosis) => diagnosis.attemptId === "pay-003");
  const assetMismatch = diagnoses.find((diagnosis) => diagnosis.attemptId === "pay-004");

  assert(successful?.routeConfidence === "high", "Successful route should have high confidence");
  assert(insufficient?.primaryCause.includes("outbound capacity"), "Insufficient capacity should name outbound liquidity");
  assert(offline?.primaryCause.includes("offline peer"), "Offline peer failure should name peer status");
  assert(assetMismatch?.primaryCause.includes("payment asset"), "Asset mismatch should be visible");
  assert(diagnoses.every((diagnosis) => diagnosis.retryHint.length > 0), "Every diagnosis should include a retry hint");

  printSection("3. Week 8 invariant (routing)");
  console.log("  - Payment failure diagnostics should name a cause, not just expose an error code.");
  console.log("  - Channel capacity must be directional: inbound and outbound mean different things.");
  console.log("  - Multi-asset routing must preserve asset identity in every candidate route.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("31-channel-routing-diagnostics failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
