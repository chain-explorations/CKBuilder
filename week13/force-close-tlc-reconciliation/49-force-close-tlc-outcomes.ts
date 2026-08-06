// Lesson 49 - Force-Close TLC Outcomes
//
// Verified Fiber behavior: Fiber v0.9.0 lists on-chain TLC settlement support
// for force-closed channels. This local exercise is a simplified teaching
// model, not a decoder for Fiber witnesses, scripts, or RPC responses.

import { createHash } from "node:crypto";

type Direction = "offered" | "received";
type Outcome = "Fulfilled" | "SettledWithoutPreimage" | "Unknown";

type Tlc = { channelId: string; commitmentNumber: number; direction: Direction; tlcId: number; paymentHash: string };
type SettlementProof = Tlc & { preimage?: string };

function printSection(title: string) { console.log(`\n${title}`); console.log(`${"=".repeat(title.length)}`); }
function assert(condition: unknown, message: string) { if (!condition) throw new Error(message); }
function sha256(value: string) { return createHash("sha256").update(value).digest("hex"); }
function isCanonicalHash(value: string) { return /^[0-9a-fA-F]{64}$/.test(value) && Buffer.from(value, "hex").length === 32; }
function sameFullHash(left: string, right: string) { return isCanonicalHash(left) && isCanonicalHash(right) && left.toLowerCase() === right.toLowerCase(); }
function keyOf(row: Pick<Tlc, "channelId" | "commitmentNumber" | "direction" | "tlcId">) { return `${row.channelId}:${row.commitmentNumber}:${row.direction}:${row.tlcId}`; }

function classifyForceCloseOutcome(tlc: Tlc, proofs: SettlementProof[]): Outcome {
  if (!isCanonicalHash(tlc.paymentHash)) return "Unknown";
  const exact = proofs.filter((proof) => keyOf(proof) === keyOf(tlc));
  if (exact.length !== 1) return "Unknown";
  const [proof] = exact;
  if (!sameFullHash(proof.paymentHash, tlc.paymentHash)) return "Unknown";
  if (proof.preimage === undefined) return "SettledWithoutPreimage";
  return sameFullHash(sha256(proof.preimage), tlc.paymentHash) ? "Fulfilled" : "Unknown";
}

function unlockPartyButKeepTlcs(channel: { partyUnlocked: boolean; pendingTlcs: Tlc[] }) {
  return { ...channel, partyUnlocked: true, pendingTlcs: [...channel.pendingTlcs] };
}

function main() {
  const preimage = "week-13-preimage";
  const tlc: Tlc = { channelId: "channel-a-b", commitmentNumber: 12, direction: "offered", tlcId: 7, paymentHash: sha256(preimage) };
  const validProof: SettlementProof = { ...tlc, preimage };
  const noPreimageProof: SettlementProof = { ...tlc };

  printSection("1. Exact force-close outcomes (teaching model)");
  for (const [label, proofs] of [["exact valid preimage", [validProof]], ["exact proof without preimage", [noPreimageProof]], ["missing proof", []], ["mismatched payment hash", [{ ...validProof, paymentHash: sha256("other") }]], ["ambiguous exact proofs", [validProof, validProof]]] as const) {
    console.log(`${label.padEnd(31)} -> ${classifyForceCloseOutcome(tlc, proofs as SettlementProof[])}`);
  }
  assert(classifyForceCloseOutcome(tlc, [validProof]) === "Fulfilled", "An exact proof with a valid full-hash preimage must be Fulfilled");
  assert(classifyForceCloseOutcome(tlc, [noPreimageProof]) === "SettledWithoutPreimage", "An exact proof without a preimage must remain distinguishable");
  assert(classifyForceCloseOutcome(tlc, []) === "Unknown", "A missing proof must not be guessed");
  assert(classifyForceCloseOutcome(tlc, [{ ...validProof, paymentHash: sha256("other") }]) === "Unknown", "A mismatched proof hash must not settle a TLC");
  assert(classifyForceCloseOutcome(tlc, [validProof, validProof]) === "Unknown", "Multiple exact proofs are ambiguous in this teaching model");
  const malformedTlc: Tlc = { ...tlc, paymentHash: "zz" };
  assert(classifyForceCloseOutcome(malformedTlc, [{ ...malformedTlc }]) === "Unknown", "Malformed no-preimage hashes must remain Unknown");

  printSection("2. Party unlock does not erase pending TLCs");
  const unlocked = unlockPartyButKeepTlcs({ partyUnlocked: false, pendingTlcs: [tlc] });
  console.log(`party unlocked: ${unlocked.partyUnlocked}`);
  console.log(`pending TLCs:   ${unlocked.pendingTlcs.map(keyOf).join(", ")}`);
  assert(unlocked.partyUnlocked, "The party unlock should be recorded");
  assert(unlocked.pendingTlcs.length === 1 && keyOf(unlocked.pendingTlcs[0]) === keyOf(tlc), "Party-level unlocks must retain pending TLCs for separate reconciliation");

  printSection("3. Boundary");
  console.log("Verified: Fiber v0.9.0 advertises on-chain TLC settlement for force-closed channels.");
  console.log("Teaching model: exact keys, proof cardinality, and outcomes here are local safety rules, not a Fiber protocol specification.");
}

try { main(); process.exit(0); } catch (error) { console.error("49-force-close-tlc-outcomes failed."); console.error(error instanceof Error ? error.message : error); process.exit(1); }
