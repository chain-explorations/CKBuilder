// Lesson 39 - CKB And CCH Evidence Boundary
//
// Fiber channels are backed by CKB funding transactions, while CCH is a separate
// optional cross-chain surface. Week 10 had to keep those two evidence paths
// separate instead of treating missing CCH as generic payment failure.

type SourceStatus = "available" | "unavailable" | "not-configured" | "optional-missing";

type ChannelFundingCheck = {
  channelId: string;
  fundingOutpoint: string;
  ckbTxStatus: SourceStatus;
  conclusion: string;
};

type CchCheck = {
  paymentHash: string;
  methodExposed: boolean;
  requiredByEnvironment: boolean;
  status: SourceStatus;
  conclusion: string;
};

const fundingChecks: ChannelFundingCheck[] = [
  {
    channelId: "alpha-beta",
    fundingOutpoint: "0xckb_alpha_beta:0x0",
    ckbTxStatus: "available",
    conclusion: "CKB RPC can read the channel funding transaction",
  },
  {
    channelId: "beta-gamma",
    fundingOutpoint: "0xckb_beta_gamma:0x0",
    ckbTxStatus: "unavailable",
    conclusion: "funding lookup failed and must remain a source status, not an empty-success row",
  },
];

const cchChecks: CchCheck[] = [
  {
    paymentHash: "0xregular_fiber_payment",
    methodExposed: false,
    requiredByEnvironment: false,
    status: "optional-missing",
    conclusion: "missing CCH order lookup does not block generic Fiber payment diagnosis",
  },
  {
    paymentHash: "0xcch_required_payment",
    methodExposed: false,
    requiredByEnvironment: true,
    status: "unavailable",
    conclusion: "environment requires CCH proof, so missing get_cch_order is a source gap",
  },
];

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function evaluateCch(paymentHash: string, methodExposed: boolean, requiredByEnvironment: boolean): CchCheck {
  if (methodExposed) {
    return {
      paymentHash,
      methodExposed,
      requiredByEnvironment,
      status: "available",
      conclusion: "CCH order lookup can be included as cross-chain evidence",
    };
  }

  return {
    paymentHash,
    methodExposed,
    requiredByEnvironment,
    status: requiredByEnvironment ? "unavailable" : "optional-missing",
    conclusion: requiredByEnvironment
      ? "environment requires CCH proof, so missing get_cch_order is a source gap"
      : "missing CCH order lookup does not block generic Fiber payment diagnosis",
  };
}

function printChecks() {
  printSection("1. CKB funding checks");
  for (const check of fundingChecks) {
    console.log(`${check.channelId}: ${check.fundingOutpoint}`);
    console.log(`  CKB tx: ${check.ckbTxStatus}`);
    console.log(`  ${check.conclusion}`);
  }

  printSection("2. CCH checks");
  for (const check of cchChecks) {
    console.log(`${check.paymentHash}: ${check.status}`);
    console.log(`  required: ${check.requiredByEnvironment}`);
    console.log(`  ${check.conclusion}`);
  }
}

function main() {
  printChecks();

  const optional = evaluateCch("0xoptional", false, false);
  const required = evaluateCch("0xrequired", false, true);

  assert(fundingChecks.some((check) => check.ckbTxStatus === "available"), "At least one channel should have readable CKB funding evidence");
  assert(fundingChecks.some((check) => check.ckbTxStatus === "unavailable"), "Failed CKB funding lookups should remain visible");
  assert(optional.status === "optional-missing", "CCH should be optional unless the environment requires it");
  assert(required.status === "unavailable", "Required missing CCH should become a source gap");
  assert(optional.conclusion.includes("generic Fiber payment"), "Optional CCH should not block generic payment diagnosis");

  printSection("3. Week 10 invariant (CKB/CCH)");
  console.log("  - Fiber channel diagnostics should follow funding outpoints back to CKB RPC evidence.");
  console.log("  - CKB funding lookup failure is a source status, not proof the channel has no funding.");
  console.log("  - CCH evidence is separate optional coverage unless the environment explicitly requires it.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("39-ckb-cch-evidence-boundary failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
