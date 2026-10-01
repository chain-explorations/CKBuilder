import assert from "node:assert/strict";

type Cell = { owner: "initiator" | "acceptor" | "channel"; asset: "CKB" | "UDT"; amount: bigint };
type FundingPlan = {
  initiatorFundingInput: Cell;
  initiatorOutputs: Cell[];
  acceptorUdtChange: Cell;
  acceptorUdtInput: Cell;
  acceptorLockDep: string;
};
type FundingTransaction = { inputs?: Cell[]; outputs: Cell[]; witnesses: string[]; cellDeps: string[] };

function buildDualFundedUdtTransaction(plan: FundingPlan): FundingTransaction {
  const inputs = [plan.initiatorFundingInput, plan.acceptorUdtInput];
  const outputs = [...plan.initiatorOutputs, plan.acceptorUdtChange];
  const witnesses = ["initiator-lock", "acceptor-udt-lock:reserved"];
  const cellDeps = [plan.acceptorLockDep];
  return { inputs, outputs, witnesses, cellDeps };
}

function audit(plan: FundingPlan, tx: FundingTransaction): string[] {
  const failures: string[] = [];
  if (tx.outputs.length !== plan.initiatorOutputs.length + 1) failures.push("output count or preserved output missing");
  for (const [index, output] of plan.initiatorOutputs.entries()) {
    if (tx.outputs[index] !== output) failures.push(`initiator output ${index} changed order or identity`);
  }
  if (tx.outputs.at(-1) !== plan.acceptorUdtChange) failures.push("acceptor UDT change missing");
  const acceptorInputIndex = tx.inputs?.findIndex((input) => input === plan.acceptorUdtInput) ?? -1;
  if (acceptorInputIndex < 0) failures.push("acceptor UDT input missing");
  if (acceptorInputIndex < 0 || tx.witnesses[acceptorInputIndex] !== "acceptor-udt-lock:reserved") {
    failures.push("acceptor lock witness not reserved");
  }
  if (acceptorInputIndex >= 0 && !tx.cellDeps.includes(plan.acceptorLockDep)) {
    failures.push("UDT lock dependency missing");
  }
  return failures;
}

const plan: FundingPlan = {
  initiatorFundingInput: { owner: "initiator", asset: "CKB", amount: 200n },
  initiatorOutputs: [
    { owner: "channel", asset: "UDT", amount: 90n },
    { owner: "initiator", asset: "UDT", amount: 10n },
    { owner: "initiator", asset: "CKB", amount: 42n },
  ],
  acceptorUdtChange: { owner: "acceptor", asset: "UDT", amount: 5n },
  acceptorUdtInput: { owner: "acceptor", asset: "UDT", amount: 45n },
  acceptorLockDep: "dep:acceptor-udt-lock",
};

const complete = buildDualFundedUdtTransaction(plan);
assert.deepEqual(audit(plan, complete), []);

const truncated: FundingTransaction = {
  ...complete,
  outputs: [plan.initiatorOutputs[0], plan.acceptorUdtChange],
};
assert.ok(audit(plan, truncated).some((failure) => failure.includes("output")));

const missingWitness: FundingTransaction = { ...complete, witnesses: ["initiator-lock"] };
assert.ok(audit(plan, missingWitness).includes("acceptor lock witness not reserved"));

const wrongWitnessPosition: FundingTransaction = {
  ...complete,
  witnesses: ["acceptor-udt-lock:reserved", "initiator-lock"],
};
assert.ok(audit(plan, wrongWitnessPosition).includes("acceptor lock witness not reserved"));

const missingAcceptorInput: FundingTransaction = { ...complete, inputs: [] };
assert.ok(audit(plan, missingAcceptorInput).includes("acceptor UDT input missing"));

const noExtraCkbInputs: FundingTransaction = { ...complete, cellDeps: [] };
assert.ok(audit(plan, noExtraCkbInputs).includes("UDT lock dependency missing"));

const reordered: FundingTransaction = {
  ...complete,
  outputs: [plan.initiatorOutputs[1], plan.initiatorOutputs[0], plan.initiatorOutputs[2], plan.acceptorUdtChange],
};
assert.ok(audit(plan, reordered).some((failure) => failure.includes("order")));

console.log("Exercise 84 — dual-funded UDT transaction completeness");
console.table([
  { case: "complete transaction", failures: audit(plan, complete).length },
  { case: "initiator outputs truncated", failures: audit(plan, truncated).length },
  { case: "acceptor witness absent", failures: audit(plan, missingWitness).length },
  { case: "acceptor witness at wrong index", failures: audit(plan, wrongWitnessPosition).length },
  { case: "acceptor UDT input absent", failures: audit(plan, missingAcceptorInput).length },
  { case: "dependency absent without extra CKB", failures: audit(plan, noExtraCkbInputs).length },
  { case: "initiator outputs reordered", failures: audit(plan, reordered).length },
]);
console.log("PASS: funding succeeds only when outputs, witnesses, and dependencies remain complete");
