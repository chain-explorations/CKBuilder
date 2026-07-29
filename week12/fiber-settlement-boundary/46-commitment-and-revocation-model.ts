// Lesson 46 - Commitment And Revocation Model
//
// Payment channels are safe only if the latest state is distinguishable from
// stale state. This exercise models why commitment number, revocation evidence,
// and dispute window matter before anything is treated as settlement-safe.

type Commitment = {
  commitmentNumber: number;
  localBalanceShannons: bigint;
  remoteBalanceShannons: bigint;
  signedByLocal: boolean;
  signedByRemote: boolean;
  revoked: boolean;
};

type CommitmentPosture = {
  latestCommitmentNumber: number;
  staleCommitments: number[];
  latestFullySigned: boolean;
  staleStateRisk: "none" | "watch" | "danger";
  reason: string;
};

const commitments: Commitment[] = [
  {
    commitmentNumber: 5,
    localBalanceShannons: 120_000_000n,
    remoteBalanceShannons: 80_000_000n,
    signedByLocal: true,
    signedByRemote: true,
    revoked: true,
  },
  {
    commitmentNumber: 6,
    localBalanceShannons: 100_000_000n,
    remoteBalanceShannons: 100_000_000n,
    signedByLocal: true,
    signedByRemote: true,
    revoked: true,
  },
  {
    commitmentNumber: 7,
    localBalanceShannons: 90_000_000n,
    remoteBalanceShannons: 110_000_000n,
    signedByLocal: true,
    signedByRemote: true,
    revoked: false,
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function evaluateCommitments(rows: Commitment[]): CommitmentPosture {
  const ordered = [...rows].sort((a, b) => a.commitmentNumber - b.commitmentNumber);
  const latest = ordered[ordered.length - 1];
  const stale = ordered.slice(0, -1);
  const unrevokedStale = stale.filter((item) => !item.revoked);

  assert(latest, "At least one commitment is required");

  if (unrevokedStale.length > 0) {
    return {
      latestCommitmentNumber: latest.commitmentNumber,
      staleCommitments: stale.map((item) => item.commitmentNumber),
      latestFullySigned: latest.signedByLocal && latest.signedByRemote,
      staleStateRisk: "danger",
      reason: "an older commitment is not revoked, so stale-state settlement risk remains",
    };
  }

  if (!latest.signedByLocal || !latest.signedByRemote) {
    return {
      latestCommitmentNumber: latest.commitmentNumber,
      staleCommitments: stale.map((item) => item.commitmentNumber),
      latestFullySigned: false,
      staleStateRisk: "watch",
      reason: "old commitments are revoked, but the latest state is not fully signed",
    };
  }

  return {
    latestCommitmentNumber: latest.commitmentNumber,
    staleCommitments: stale.map((item) => item.commitmentNumber),
    latestFullySigned: true,
    staleStateRisk: "none",
    reason: "older commitments are revoked and the latest state is fully signed",
  };
}

function printPosture(posture: CommitmentPosture) {
  printSection("1. Commitment posture");
  console.log(`latest:       ${posture.latestCommitmentNumber}`);
  console.log(`stale:        ${posture.staleCommitments.join(", ")}`);
  console.log(`fully signed: ${posture.latestFullySigned}`);
  console.log(`risk:         ${posture.staleStateRisk}`);
  console.log(`reason:       ${posture.reason}`);
}

function main() {
  const posture = evaluateCommitments(commitments);
  printPosture(posture);

  assert(posture.latestCommitmentNumber === 7, "Latest commitment should be highest commitment number");
  assert(posture.staleCommitments.includes(5) && posture.staleCommitments.includes(6), "Older states should be stale");
  assert(posture.latestFullySigned, "Latest commitment should be fully signed");
  assert(posture.staleStateRisk === "none", "Revoked stale commitments should remove stale-state risk");
  assert(posture.reason.includes("revoked"), "Posture should explain revocation");

  printSection("2. Week 12 invariant (commitments)");
  console.log("  - Channel settlement safety depends on latest-state evidence, not just channel existence.");
  console.log("  - Old signed states are dangerous unless revocation evidence makes them unusable.");
  console.log("  - A diagnostics tool should distinguish latest commitment, stale commitment, and revoked commitment.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("46-commitment-and-revocation-model failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
