// Lesson 50 - Exact TLC Proof Mapping
//
// Verified Fiber behavior: v0.9.0 release notes include on-chain TLC
// settlement support for force-closed channels. This script is a deterministic
// teaching model; it does not decode Fiber's production cells or witnesses.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

type Direction = "offered" | "received";
type HashAlgorithm = "sha256";
type OutPoint = `${string}:${number}`;
type Tlc = { direction: Direction; tlcId: number; paymentHash: string; hashAlgorithm: HashAlgorithm };
type PendingSnapshot = { nodeId: string; channelId: string; sequence: number; commitmentOutPoint: OutPoint; pendingTlcs: Tlc[]; authTag: string };
type UnsignedSnapshot = Omit<PendingSnapshot, "authTag">;
type Cell = { outPoint: OutPoint; previousOutPoint: OutPoint; kind: "commitment" | "successor" | "lookalike"; snapshotDigest?: string };
type Witness = { inputIndex: number; tlcIndex: number; direction: Direction; tlcId: number; paymentHash: string; hashAlgorithm: HashAlgorithm };
type Mapping = { result: "Mapped" | "Unknown"; reason: string; tlc?: Tlc };

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function signSnapshot(snapshot: UnsignedSnapshot, secret: string) {
  return createHmac("sha256", secret).update(JSON.stringify(snapshot)).digest("hex");
}

function snapshotWithTag(snapshot: UnsignedSnapshot, secret: string): PendingSnapshot {
  return { ...snapshot, authTag: signSnapshot(snapshot, secret) };
}

function sameFullHash(left: string, right: string) {
  if (!/^[0-9a-fA-F]{64}$/.test(left) || !/^[0-9a-fA-F]{64}$/.test(right)) return false;
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === 32 && b.length === 32 && timingSafeEqual(a, b);
}

function tlcKey(tlc: Pick<Tlc, "direction" | "tlcId">) {
  return `${tlc.direction}:${tlc.tlcId}`;
}

function orderedTlcDigest(pendingTlcs: Tlc[]) {
  return createHash("sha256").update(JSON.stringify(pendingTlcs)).digest("hex");
}

function mapWitnessToTlc(input: {
  fundingOutPoint: OutPoint;
  commitment: Cell;
  successor: Cell;
  previousSnapshot: PendingSnapshot;
  snapshot: PendingSnapshot;
  witness: Witness;
  secret: string;
}): Mapping {
  const { fundingOutPoint, commitment, successor, previousSnapshot, snapshot, witness, secret } = input;
  const expectedPreviousTag = signSnapshot({ nodeId: previousSnapshot.nodeId, channelId: previousSnapshot.channelId, sequence: previousSnapshot.sequence, commitmentOutPoint: previousSnapshot.commitmentOutPoint, pendingTlcs: previousSnapshot.pendingTlcs }, secret);
  const expectedTag = signSnapshot({ nodeId: snapshot.nodeId, channelId: snapshot.channelId, sequence: snapshot.sequence, commitmentOutPoint: snapshot.commitmentOutPoint, pendingTlcs: snapshot.pendingTlcs }, secret);
  if (!sameFullHash(previousSnapshot.authTag, expectedPreviousTag)) return { result: "Unknown", reason: "unauthenticated prior snapshot" };
  if (!sameFullHash(snapshot.authTag, expectedTag)) return { result: "Unknown", reason: "unauthenticated snapshot" };
  if (snapshot.nodeId !== previousSnapshot.nodeId || snapshot.channelId !== previousSnapshot.channelId || snapshot.sequence <= previousSnapshot.sequence) return { result: "Unknown", reason: "reordered snapshot" };
  if (commitment.kind !== "commitment" || commitment.previousOutPoint !== fundingOutPoint) return { result: "Unknown", reason: "wrong funding predecessor" };
  if (!commitment.snapshotDigest || !sameFullHash(commitment.snapshotDigest, orderedTlcDigest(snapshot.pendingTlcs))) return { result: "Unknown", reason: "commitment-bound TLC order mismatch" };
  if (previousSnapshot.commitmentOutPoint !== commitment.outPoint || snapshot.commitmentOutPoint !== commitment.outPoint || successor.kind !== "successor" || successor.previousOutPoint !== commitment.outPoint) return { result: "Unknown", reason: "broken successor lineage" };
  if (witness.inputIndex !== 0) return { result: "Unknown", reason: "wrong witness input index" };
  const tlc = snapshot.pendingTlcs[witness.tlcIndex];
  if (!tlc) return { result: "Unknown", reason: "TLC index out of range" };
  if (tlc.direction !== witness.direction || tlc.tlcId !== witness.tlcId) return { result: "Unknown", reason: "direction-aware TLC identity mismatch" };
  if (tlc.hashAlgorithm !== witness.hashAlgorithm || !sameFullHash(tlc.paymentHash, witness.paymentHash)) return { result: "Unknown", reason: "full payment hash mismatch" };
  return { result: "Mapped", reason: "exact lineage, snapshot, index, identity, and full hash", tlc };
}

function partyUnlockRetainsPendingTlcs(snapshot: PendingSnapshot, partyBalanceUnlock: 0xfe | 0xff) {
  return { partyBalanceUnlock, pendingTlcs: [...snapshot.pendingTlcs] };
}

function main() {
  const secret = "week-13-authenticated-snapshot";
  const fundingOutPoint: OutPoint = "0xfunding:0";
  const commitment: Cell = { outPoint: "0xcommitment:0", previousOutPoint: fundingOutPoint, kind: "commitment" };
  const successor: Cell = { outPoint: "0xsuccessor:0", previousOutPoint: commitment.outPoint, kind: "successor" };
  const samePrefix = "ab".repeat(20);
  const offered: Tlc = { direction: "offered", tlcId: 42, paymentHash: `${samePrefix}${"01".repeat(12)}`, hashAlgorithm: "sha256" };
  const received: Tlc = { direction: "received", tlcId: 42, paymentHash: `${samePrefix}${"02".repeat(12)}`, hashAlgorithm: "sha256" };
  const previousSnapshot = snapshotWithTag({ nodeId: "node-a", channelId: "channel-a-b", sequence: 4, commitmentOutPoint: commitment.outPoint, pendingTlcs: [offered, received] }, secret);
  const snapshot = snapshotWithTag({ ...previousSnapshot, sequence: 5, authTag: undefined } as UnsignedSnapshot, secret);
  commitment.snapshotDigest = orderedTlcDigest(snapshot.pendingTlcs);
  const witness: Witness = { inputIndex: 0, tlcIndex: 0, ...offered };
  const exact = { fundingOutPoint, commitment, successor, previousSnapshot, snapshot, witness, secret };

  printSection("1. Exact lineage and witness-index proof mapping");
  console.log(`funding -> commitment: ${fundingOutPoint} -> ${commitment.outPoint}`);
  console.log(`commitment -> successor: ${commitment.outPoint} -> ${successor.outPoint}`);
  console.log(`witness index ${witness.tlcIndex} maps to ${tlcKey(offered)} with full ${offered.hashAlgorithm} hash`);
  assert(mapWitnessToTlc(exact).result === "Mapped", "Exact funding lineage, authenticated order, index, identity, and full hash must map");
  assert(tlcKey(offered) !== tlcKey(received), "Offered and received TLCs with the same numeric ID must remain distinct");

  printSection("2. Rejected lookalikes and partial matches");
  const lookalike = { ...successor, outPoint: "0xlookalike:0" as OutPoint, previousOutPoint: fundingOutPoint, kind: "lookalike" as const };
  const reordered = snapshotWithTag({ ...previousSnapshot, sequence: 3, authTag: undefined } as UnsignedSnapshot, secret);
  const unauthenticated = { ...snapshot, authTag: "00".repeat(32) };
  const prefixOnlyHash = `${samePrefix}${"03".repeat(12)}`;
  const outcomes = [
    ["unrelated lookalike cell", mapWitnessToTlc({ ...exact, successor: lookalike })],
    ["wrong predecessor", mapWitnessToTlc({ ...exact, commitment: { ...commitment, previousOutPoint: "0xother:0" } })],
    ["out-of-range TLC index", mapWitnessToTlc({ ...exact, witness: { ...witness, tlcIndex: 9 } })],
    ["reordered snapshot", mapWitnessToTlc({ ...exact, snapshot: reordered })],
    ["unauthenticated snapshot", mapWitnessToTlc({ ...exact, snapshot: unauthenticated })],
    ["forged prior baseline", mapWitnessToTlc({ ...exact, previousSnapshot: { ...previousSnapshot, authTag: "00".repeat(32) } })],
    ["mismatched full hash", mapWitnessToTlc({ ...exact, witness: { ...witness, paymentHash: received.paymentHash } })],
    ["prefix-only collision", mapWitnessToTlc({ ...exact, witness: { ...witness, paymentHash: prefixOnlyHash } })],
  ] as const;
  for (const [label, outcome] of outcomes) console.log(`${label.padEnd(28)} -> ${outcome.result}: ${outcome.reason}`);
  for (const [, outcome] of outcomes) assert(outcome.result === "Unknown", "Every rejected mapping fixture must remain Unknown");
  assert(offered.paymentHash.slice(0, 40) === received.paymentHash.slice(0, 40), "Fixture must share a 20-byte prefix");
  assert(!sameFullHash(offered.paymentHash, `${offered.paymentHash}zz`), "Non-canonical hash suffixes must never compare equal");
  assert(!sameFullHash(offered.paymentHash, offered.paymentHash.slice(0, 63)), "Short or odd-length hashes must never compare equal");
  const reorderedListSnapshot = snapshotWithTag({ ...snapshot, pendingTlcs: [received, offered], authTag: undefined } as UnsignedSnapshot, secret);
  const reorderedListWitness: Witness = { inputIndex: 0, tlcIndex: 0, ...received };
  assert(mapWitnessToTlc({ ...exact, snapshot: reorderedListSnapshot, witness: reorderedListWitness }).result === "Unknown", "A newly authenticated TLC-list reorder must still fail the commitment-bound order check");

  printSection("3. Removed proof and party unlock boundary");
  const sibling = { ...offered, tlcId: 43 };
  assert(mapWitnessToTlc({ ...exact, witness: { ...witness, tlcId: sibling.tlcId } }).result === "Unknown", "A removed proof cannot transfer to a sibling TLC");
  for (const partyBalanceUnlock of [0xfe, 0xff] as const) {
    const retained = partyUnlockRetainsPendingTlcs(snapshot, partyBalanceUnlock);
    console.log(`0x${partyBalanceUnlock.toString(16)} party unlock retains ${retained.pendingTlcs.length} pending TLCs`);
    assert(retained.pendingTlcs.length === 2, "Party balance unlocks must retain every pending TLC");
  }

  printSection("4. Boundary");
  console.log("Verified: Fiber v0.9.0 advertises on-chain TLC settlement for force-closed channels.");
  console.log("Teaching model: this fixture defines a conservative application mapping, not Fiber's production wire format.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("50-exact-tlc-proof-mapping failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
