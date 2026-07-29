// Lesson 45 - Channel As CKB State Machine
//
// Fiber channels move payments off-chain, but the channel still has a CKB
// anchor. This exercise models the channel lifecycle as evidence that crosses
// from funding outpoint to off-chain updates to closing and settlement.

type ChannelPhase = "funding" | "ready" | "closing" | "settled";

type ChannelEvent = {
  phase: ChannelPhase;
  source: "fiber-rpc" | "ckb-rpc" | "operator-log";
  evidenceId: string;
  description: string;
};

type ChannelState = {
  channelId: string;
  fundingOutpoint: string;
  latestCommitmentNumber: number;
  phase: ChannelPhase;
  evidence: ChannelEvent[];
};

const channel: ChannelState = {
  channelId: "alpha-beta",
  fundingOutpoint: "0xalpha_beta_funding:0x0",
  latestCommitmentNumber: 7,
  phase: "ready",
  evidence: [
    {
      phase: "funding",
      source: "ckb-rpc",
      evidenceId: "ckb-funding-tx",
      description: "CKB RPC can read the funding transaction outpoint",
    },
    {
      phase: "ready",
      source: "fiber-rpc",
      evidenceId: "fiber-channel-ready",
      description: "Fiber reports the channel as ready with active off-chain state",
    },
  ],
};

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function advanceChannel(current: ChannelState, event: ChannelEvent): ChannelState {
  const order: ChannelPhase[] = ["funding", "ready", "closing", "settled"];
  const currentIndex = order.indexOf(current.phase);
  const nextIndex = order.indexOf(event.phase);

  assert(nextIndex >= currentIndex, "Channel lifecycle should not move backward");

  return {
    ...current,
    phase: event.phase,
    evidence: [...current.evidence, event],
  };
}

function printChannel(state: ChannelState) {
  printSection("1. Channel state");
  console.log(`channel:      ${state.channelId}`);
  console.log(`funding:      ${state.fundingOutpoint}`);
  console.log(`commitment:   ${state.latestCommitmentNumber}`);
  console.log(`phase:        ${state.phase}`);

  printSection("2. Evidence");
  for (const event of state.evidence) {
    console.log(`${event.phase}: ${event.source}:${event.evidenceId}`);
    console.log(`  ${event.description}`);
  }
}

function main() {
  const closing = advanceChannel(channel, {
    phase: "closing",
    source: "fiber-rpc",
    evidenceId: "fiber-channel-closing",
    description: "Fiber reports that the channel has entered closing state",
  });

  const settled = advanceChannel(closing, {
    phase: "settled",
    source: "ckb-rpc",
    evidenceId: "ckb-close-confirmed",
    description: "CKB RPC confirms the close transaction past the required depth",
  });

  printChannel(settled);

  assert(settled.phase === "settled", "Channel should reach settled phase");
  assert(settled.evidence.some((event) => event.source === "ckb-rpc" && event.phase === "funding"), "Funding needs CKB evidence");
  assert(settled.evidence.some((event) => event.source === "fiber-rpc" && event.phase === "ready"), "Ready state needs Fiber evidence");
  assert(settled.evidence.some((event) => event.source === "ckb-rpc" && event.phase === "settled"), "Settlement needs CKB evidence");
  assert(settled.fundingOutpoint.includes(":0x"), "Funding outpoint should retain tx hash plus index shape");

  printSection("3. Week 12 invariant (channel state)");
  console.log("  - A Fiber channel is off-chain for speed, but anchored by a CKB funding outpoint.");
  console.log("  - Ready channel evidence and settled channel evidence come from different source boundaries.");
  console.log("  - Settlement diagnostics should not collapse funding, off-chain state, closing, and finality into one label.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("45-channel-as-ckb-state-machine failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
