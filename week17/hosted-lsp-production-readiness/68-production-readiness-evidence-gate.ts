// Lesson 68 - Production-readiness evidence gate
type Classification = "Released" | "Prototype" | "Blocked" | "Unknown";
type Claim = { name: string; releaseTag?: string; merged?: boolean; tests?: string[]; requiredTests?: string[]; blockers?: string[]; primarySource?: string };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function classify(claim: Claim): Classification {
  if (!claim.primarySource) return "Unknown";
  const required = claim.requiredTests ?? []; const passed = new Set(claim.tests ?? []); const missing = required.filter(test => !passed.has(test));
  if (claim.releaseTag && claim.merged && missing.length === 0 && (claim.blockers?.length ?? 0) === 0) return "Released";
  if ((claim.blockers?.length ?? 0) > 0 || missing.length > 0) return "Blocked";
  if (claim.merged || (claim.tests?.length ?? 0) > 0) return "Prototype";
  return "Unknown";
}
function main() {
  const requiredHosted = ["full-ci", "standalone-sdk-e2e", "crash-every-boundary", "external-signer-watchtower", "credential-recovery", "production-policy"];
  const claims: Claim[] = [
    { name: "Fiber v0.9.0 settlement foundations", releaseTag: "v0.9.0", merged: true, tests: ["release-suite"], requiredTests: ["release-suite"], blockers: [], primarySource: "github.com/nervosnetwork/fiber/releases/tag/v0.9.0" },
    { name: "Hosted LSP production safe", merged: false, tests: ["focused-tests"], requiredTests: requiredHosted, blockers: ["signer policy", "continuation journal", "watchtower recovery", "credential recovery"], primarySource: "github.com/nervosnetwork/fiber/issues/1625" },
    { name: "Hosted branch prototype", merged: false, tests: ["focused-tests"], requiredTests: [], blockers: [], primarySource: "github.com/nervosnetwork/fiber/pull/1623" },
    { name: "Marketing-only claim" }
  ];
  section("1. Classify claims from evidence, never enthusiasm");
  const report = claims.map(claim => ({ claim: claim.name, classification: classify(claim) }));
  assert(report[0].classification === "Released", "Tagged, merged, tested, unblocked foundation is released");
  assert(report[1].classification === "Blocked", "Open production gaps override prototype coverage");
  assert(report[2].classification === "Prototype", "Focused evidence without release remains prototype");
  assert(report[3].classification === "Unknown", "Unsupported claim remains unknown");
  section("2. Passing local exercises cannot manufacture release evidence");
  const locallyGreen = { ...claims[1], tests: ["focused-tests", ...requiredHosted], blockers: claims[1].blockers };
  assert(classify(locallyGreen) === "Blocked", "Local simulations do not clear authoritative upstream blockers");
  const noBlockersButUntagged = { ...locallyGreen, blockers: [] };
  assert(classify(noBlockersButUntagged) === "Prototype", "Complete tests without merged tagged artifact are not released behavior");
  section("3. Operational readiness audit");
  const gates = requiredHosted.map(name => ({ name, satisfied: (claims[1].tests ?? []).includes(name) }));
  for (const row of report) console.log(`${row.classification.padEnd(9)} ${row.claim}`);
  for (const gate of gates) console.log(`${gate.satisfied ? "PASS" : "OPEN"}      ${gate.name}`);
  assert(gates.every(gate => !gate.satisfied), "The source explicitly leaves the production gates open");
  section("4. Boundary");
  console.log("CKB node health is a dependency gate; it cannot prove an experimental hosted service is released.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
