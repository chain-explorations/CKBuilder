// Lesson 41 - Fiber Incident Sequence
//
// Week 11 moves from diagnostics to replay. A useful incident view has to prove
// the sequence from retained Fiber payment rows: baseline success, routed
// failure, and recovered success.

type PaymentStatus = "success" | "failed";

type PaymentRow = {
  id: string;
  paymentHash: string;
  status: PaymentStatus;
  createdAtMs: number;
  amountShannons: bigint;
  feeShannons: bigint;
  routeFingerprint: string;
  errorText?: string;
};

type IncidentReplay = {
  version: "reef.payment_incident.v1";
  baseline: PaymentRow;
  failure: PaymentRow;
  recovery: PaymentRow;
  failureAfterBaselineMs: number;
  recoveryAfterFailureMs: number;
  samePaymentShape: boolean;
  causalRepairProven: false;
};

const rows: PaymentRow[] = [
  {
    id: "pay-baseline",
    paymentHash: "0xsuccess_before",
    status: "success",
    createdAtMs: 1_000,
    amountShannons: 100_000_000n,
    feeShannons: 100_000n,
    routeFingerprint: "alpha>beta>gamma:100000000:100000",
  },
  {
    id: "pay-failure",
    paymentHash: "0xfailure_during_outage",
    status: "failed",
    createdAtMs: 31_000,
    amountShannons: 100_000_000n,
    feeShannons: 100_000n,
    routeFingerprint: "alpha>beta>gamma:100000000:100000",
    errorText: "no path found",
  },
  {
    id: "pay-recovery",
    paymentHash: "0xsuccess_after",
    status: "success",
    createdAtMs: 76_200,
    amountShannons: 100_000_000n,
    feeShannons: 100_000n,
    routeFingerprint: "alpha>beta>gamma:100000000:100000",
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function buildReplay(payments: PaymentRow[]): IncidentReplay {
  const ordered = [...payments].sort((a, b) => a.createdAtMs - b.createdAtMs);
  const failureIndex = ordered.findIndex((row) => row.status === "failed");

  assert(failureIndex > 0, "Incident needs a successful baseline before failure");
  assert(failureIndex < ordered.length - 1, "Incident needs a later recovery row");

  const baseline = ordered.slice(0, failureIndex).findLast((row) => row.status === "success");
  const failure = ordered[failureIndex];
  const recovery = ordered.slice(failureIndex + 1).find((row) => row.status === "success");

  assert(baseline, "Missing baseline success");
  assert(recovery, "Missing recovered success");

  return {
    version: "reef.payment_incident.v1",
    baseline,
    failure,
    recovery,
    failureAfterBaselineMs: failure.createdAtMs - baseline.createdAtMs,
    recoveryAfterFailureMs: recovery.createdAtMs - failure.createdAtMs,
    samePaymentShape:
      baseline.routeFingerprint === failure.routeFingerprint &&
      failure.routeFingerprint === recovery.routeFingerprint,
    causalRepairProven: false,
  };
}

function printReplay(replay: IncidentReplay) {
  printSection("1. Incident sequence");
  console.log(`baseline: ${replay.baseline.id} (${replay.baseline.status})`);
  console.log(`failure:  ${replay.failure.id} (${replay.failure.errorText})`);
  console.log(`recovery: ${replay.recovery.id} (${replay.recovery.status})`);

  printSection("2. Timing");
  console.log(`failure after baseline: ${replay.failureAfterBaselineMs}ms`);
  console.log(`recovery after failure: ${replay.recoveryAfterFailureMs}ms`);
  console.log(`same payment shape:     ${replay.samePaymentShape}`);
  console.log(`causal repair proven:   ${replay.causalRepairProven}`);
}

function main() {
  const replay = buildReplay(rows);
  printReplay(replay);

  assert(replay.version === "reef.payment_incident.v1", "Incident replay should be versioned");
  assert(replay.baseline.status === "success", "Baseline should be successful");
  assert(replay.failure.status === "failed", "Middle row should be failed");
  assert(replay.recovery.status === "success", "Recovery should be successful");
  assert(replay.samePaymentShape, "Incident should compare equivalent payment shape");
  assert(replay.causalRepairProven === false, "Sequence should not become causal proof");

  printSection("3. Week 11 invariant (sequence)");
  console.log("  - Incident replay starts with retained Fiber payment rows.");
  console.log("  - A useful replay needs success, failure, and later success in chronological order.");
  console.log("  - Matching shape and timing are evidence, not proof of what repaired the route.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("41-fiber-incident-sequence failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
