// Lesson 47 - Settlement Evidence Tracker
//
// Settlement is a CKB evidence path: funding exists, a close spend appears, and
// enough confirmations accumulate. This exercise keeps those states separate so
// "closing" is not confused with "settled".

type EvidenceStatus = "available" | "missing" | "not-final";

type CkbTxEvidence = {
  txHash: string;
  status: EvidenceStatus;
  confirmations: number;
};

type SettlementEvidence = {
  channelId: string;
  fundingOutpoint: string;
  fundingTx: CkbTxEvidence;
  closeTx?: CkbTxEvidence;
  requiredConfirmations: number;
};

type SettlementStatus = {
  channelId: string;
  state: "funded" | "closing" | "settled" | "source-gap";
  proof: string[];
  missing: string[];
};

const settlement: SettlementEvidence = {
  channelId: "alpha-beta",
  fundingOutpoint: "0xalpha_beta_funding:0x0",
  fundingTx: {
    txHash: "0xalpha_beta_funding",
    status: "available",
    confirmations: 42,
  },
  closeTx: {
    txHash: "0xalpha_beta_close",
    status: "not-final",
    confirmations: 2,
  },
  requiredConfirmations: 6,
};

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function trackSettlement(evidence: SettlementEvidence): SettlementStatus {
  const proof: string[] = [];
  const missing: string[] = [];

  if (evidence.fundingTx.status !== "available") {
    missing.push("funding transaction");
  } else {
    proof.push(`funding:${evidence.fundingTx.txHash}:${evidence.fundingTx.confirmations}`);
  }

  if (!evidence.closeTx) {
    return {
      channelId: evidence.channelId,
      state: missing.length > 0 ? "source-gap" : "funded",
      proof,
      missing,
    };
  }

  if (evidence.closeTx.status === "missing") {
    missing.push("close transaction");
  } else {
    proof.push(`close:${evidence.closeTx.txHash}:${evidence.closeTx.confirmations}`);
  }

  if (missing.length > 0) {
    return {
      channelId: evidence.channelId,
      state: "source-gap",
      proof,
      missing,
    };
  }

  return {
    channelId: evidence.channelId,
    state: evidence.closeTx.confirmations >= evidence.requiredConfirmations ? "settled" : "closing",
    proof,
    missing,
  };
}

function printSettlement(status: SettlementStatus) {
  printSection("1. Settlement status");
  console.log(`channel: ${status.channelId}`);
  console.log(`state:   ${status.state}`);

  printSection("2. Proof");
  for (const item of status.proof) console.log(`  - ${item}`);
  for (const item of status.missing) console.log(`missing: ${item}`);
}

function main() {
  const status = trackSettlement(settlement);
  printSettlement(status);

  assert(status.state === "closing", "Close transaction below confirmation depth should be closing, not settled");
  assert(status.proof.some((item) => item.startsWith("funding:")), "Funding proof should be retained");
  assert(status.proof.some((item) => item.startsWith("close:")), "Close proof should be retained");
  assert(status.missing.length === 0, "No source gap should be reported when both txs are readable");
  assert(settlement.closeTx?.confirmations < settlement.requiredConfirmations, "Exercise should model not-final close tx");

  printSection("3. Week 12 invariant (settlement)");
  console.log("  - Funding evidence, close evidence, and finality depth are separate CKB facts.");
  console.log("  - A readable close transaction is not automatically final settlement.");
  console.log("  - Missing CKB evidence should become a source gap instead of an invented settlement state.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("47-settlement-evidence-tracker failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
