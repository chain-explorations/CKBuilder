// Lesson 44 - Recovery Without Causality
//
// A later matching success is strong recovery evidence. It is not proof that
// Reef knows which operator action fixed the route or which hop failed.

type RecoveryEvidence = {
  baselineHash: string;
  failedHash: string;
  recoveredHash: string;
  sameRouteFingerprint: boolean;
  sameAmount: boolean;
  recoveryAfterFailureMs: number;
  operatorActionObserved: boolean;
  structuredFailedHopObserved: boolean;
};

type RecoveryConclusion = {
  recovered: boolean;
  confidence: "high" | "medium" | "low";
  canClaimCausalRepair: boolean;
  canClaimFailedHop: boolean;
  statement: string;
};

const evidence: RecoveryEvidence = {
  baselineHash: "0xsuccess_before",
  failedHash: "0xfailure_during_outage",
  recoveredHash: "0xsuccess_after",
  sameRouteFingerprint: true,
  sameAmount: true,
  recoveryAfterFailureMs: 45_200,
  operatorActionObserved: false,
  structuredFailedHopObserved: false,
};

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function concludeRecovery(item: RecoveryEvidence): RecoveryConclusion {
  const recovered = item.sameRouteFingerprint && item.sameAmount && item.recoveryAfterFailureMs > 0;

  return {
    recovered,
    confidence: recovered ? "high" : "low",
    canClaimCausalRepair: recovered && item.operatorActionObserved && item.structuredFailedHopObserved,
    canClaimFailedHop: item.structuredFailedHopObserved,
    statement: recovered
      ? "A later matching payment succeeded after the failed attempt; Reef can claim recovery evidence, not causal repair."
      : "The retained rows do not prove a matching recovery.",
  };
}

function printConclusion(result: RecoveryConclusion) {
  printSection("1. Recovery conclusion");
  console.log(`recovered:             ${result.recovered}`);
  console.log(`confidence:            ${result.confidence}`);
  console.log(`claim causal repair:   ${result.canClaimCausalRepair}`);
  console.log(`claim failed hop:      ${result.canClaimFailedHop}`);
  console.log(`statement:             ${result.statement}`);
}

function main() {
  const result = concludeRecovery(evidence);
  printConclusion(result);

  assert(result.recovered, "Matching later success should prove recovery evidence");
  assert(result.confidence === "high", "Same shape and later success should make recovery evidence strong");
  assert(!result.canClaimCausalRepair, "No observed action plus no failed-hop proof means no causal repair claim");
  assert(!result.canClaimFailedHop, "Missing structured failed-hop evidence should keep failed hop unknown");
  assert(result.statement.includes("not causal repair"), "Conclusion should explicitly reject causal overclaiming");

  printSection("2. Week 11 invariant (recovery)");
  console.log("  - Recovery evidence is not the same as causal repair evidence.");
  console.log("  - A later matching success can close the incident loop without proving which hop failed.");
  console.log("  - Reef should be strict about what the retained Fiber rows actually prove.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("44-recovery-without-causality failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
