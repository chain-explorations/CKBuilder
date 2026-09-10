// Lesson 69 - Select the exact published commitment snapshot (Fiber PR #1649).
import { createHash } from "node:crypto";
type TlcId = { direction: "offered" | "received"; number: number };
type Snapshot = { owner: "local" | "remote"; commitmentNumber: number; tlcs: TlcId[]; balances: [number, number] };
type ClosingEvidence = { direction: "local" | "remote"; commitmentNumber: number; fundingKey: string; fundingInput: string; scriptValid: boolean; settlementWitnessHash: string };
function hash(value: unknown) { return createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function selectSnapshot(evidence: ClosingEvidence, candidates: Snapshot[], expectedFundingKey: string, expectedFundingInput = "funding:0") {
  if (!evidence.scriptValid || evidence.fundingKey !== expectedFundingKey || evidence.fundingInput !== expectedFundingInput) return { status: "Rejected", reason: "invalid commitment identity" } as const;
  const candidate = candidates.find(x => x.owner === evidence.direction && x.commitmentNumber === evidence.commitmentNumber);
  if (!candidate) return { status: "Unknown", reason: "historical snapshot unavailable" } as const;
  if (hash(candidate) !== evidence.settlementWitnessHash) return { status: "Rejected", reason: "witness hash mismatch" } as const;
  return { status: "Verified", snapshot: structuredClone(candidate) } as const;
}
const preceding: Snapshot = { owner: "remote", commitmentNumber: 41, tlcs: [{ direction: "received", number: 3 }], balances: [700, 300] };
const pending: Snapshot = { owner: "remote", commitmentNumber: 42, tlcs: [{ direction: "received", number: 3 }, { direction: "offered", number: 9 }], balances: [600, 300] };
const evidence = (snapshot: Snapshot): ClosingEvidence => ({ direction: snapshot.owner, commitmentNumber: snapshot.commitmentNumber, fundingKey: "funding-key", fundingInput: "funding:0", scriptValid: true, settlementWitnessHash: hash(snapshot) });
assert(selectSnapshot(evidence(preceding), [preceding, pending], "funding-key").status === "Verified", "Preceding commitment must select its own snapshot");
assert(selectSnapshot(evidence(pending), [preceding, pending], "funding-key").status === "Verified", "Pending commitment must select its own snapshot");
assert(selectSnapshot({ ...evidence(preceding), settlementWitnessHash: hash(pending) }, [preceding, pending], "funding-key").status === "Rejected", "Commitment number cannot borrow another witness snapshot");
assert(selectSnapshot({ ...evidence(preceding), fundingKey: "attacker" }, [preceding], "funding-key").status === "Rejected", "Funding identity mismatch must reject");
const selfAttested = { ...evidence(preceding), fundingInput: "attacker:0" };
assert(selectSnapshot(selfAttested, [preceding], "funding-key", "funding:0").status === "Rejected", "Evidence cannot self-attest an unrelated funding input");
assert(selectSnapshot(evidence(preceding), [pending], "funding-key").status === "Unknown", "Missing historical data must remain unknown");
console.log("verified preceding and pending snapshots; rejected identity/hash substitution; preserved unknown");
