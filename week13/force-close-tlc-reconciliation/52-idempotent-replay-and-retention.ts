// Lesson 52 - Idempotent Replay And Retention
//
// Simplified teaching model: proof storage, retention, and audit trails are
// application policy. They do not replace Fiber or CKB protocol validation.

import { createHash, timingSafeEqual } from "node:crypto";

type Direction = "offered" | "received";
type HashAlgorithm = "sha256";
type ProofKey = { nodeId: string; channelId: string; direction: Direction; tlcId: number };
type Proof = ProofKey & { tenantId: string; txObservationId: string; paymentHash?: string; hashAlgorithm: HashAlgorithm; legacyNoPreimage?: boolean };
type Tlc = ProofKey & { tenantId: string; paymentHash: string; hashAlgorithm: HashAlgorithm; state: "Pending" | "Fulfilled" | "Unknown" };
type Audit = { acceptedProofs: string[]; rejectedEvidence: string[]; logicalTransitions: string[]; retainedPreimages: string[]; unknownOutcomes: string[] };

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function keyOf(row: ProofKey) {
  return `${row.nodeId}:${row.channelId}:${row.direction}:${row.tlcId}`;
}

function preimageKey(tenantId: string, paymentHash: string) {
  return `${tenantId}:${paymentHash}`;
}

function isCanonicalHash(value: string) { return /^[0-9a-fA-F]{64}$/.test(value) && Buffer.from(value, "hex").length === 32; }
function sameFullHash(left: string, right: string) { return isCanonicalHash(left) && isCanonicalHash(right) && timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex")); }
function hashPreimage(preimage: string, algorithm: HashAlgorithm) { return createHash(algorithm).update(preimage).digest("hex"); }

class TenantProofStore {
  private readonly proofs = new Map<string, Proof[]>();
  private readonly tlcs = new Map<string, Tlc>();
  private readonly seenObservations = new Set<string>();
  readonly preimages = new Map<string, string>();
  readonly audit: Audit = { acceptedProofs: [], rejectedEvidence: [], logicalTransitions: [], retainedPreimages: [], unknownOutcomes: [] };

  register(tlc: Tlc) { this.tlcs.set(`${tlc.tenantId}:${keyOf(tlc)}`, tlc); }

  observe(proof: Proof) {
    const observationKey = `${proof.tenantId}:${keyOf(proof)}:${proof.txObservationId}`;
    if (this.seenObservations.has(observationKey)) return false;
    const stored = this.tlcs.get(`${proof.tenantId}:${keyOf(proof)}`);
    if (stored?.state === "Fulfilled") {
      this.audit.rejectedEvidence.push(`${proof.tenantId}:${keyOf(proof)} late proof after fulfillment`);
      this.audit.unknownOutcomes.push(`${proof.tenantId}:${keyOf(proof)} late proof quarantined`);
      return false;
    }
    this.seenObservations.add(observationKey);
    const proofKey = `${proof.tenantId}:${keyOf(proof)}`;
    this.proofs.set(proofKey, [...(this.proofs.get(proofKey) ?? []), proof]);
    this.audit.acceptedProofs.push(`${proof.tenantId}:${keyOf(proof)}@${proof.txObservationId}`);
    return true;
  }

  resolve(tlc: Tlc, requestingTenantId: string, preimage: string) {
    if (requestingTenantId !== tlc.tenantId) {
      this.audit.rejectedEvidence.push(`tenant ${requestingTenantId} cannot resolve ${tlc.tenantId}:${keyOf(tlc)}`);
      this.audit.unknownOutcomes.push(`${requestingTenantId}:${keyOf(tlc)} tenant mismatch`);
      return "Unknown" as const;
    }
    const stored = this.tlcs.get(`${tlc.tenantId}:${keyOf(tlc)}`);
    const proofs = this.proofs.get(`${tlc.tenantId}:${keyOf(tlc)}`) ?? [];
    if (!stored || proofs.length !== 1 || proofs[0].legacyNoPreimage || !sameFullHash(proofs[0].paymentHash ?? "", stored.paymentHash) || proofs[0].hashAlgorithm !== stored.hashAlgorithm || !sameFullHash(hashPreimage(preimage, stored.hashAlgorithm), stored.paymentHash)) {
      const reason = !stored || proofs.length === 0 ? "missing exact proof" : proofs.length > 1 ? "ambiguous exact proofs" : proofs[0].legacyNoPreimage ? "legacy no-preimage proof" : "invalid preimage or payment hash";
      this.audit.rejectedEvidence.push(`${tlc.tenantId}:${keyOf(tlc)} ${reason}`);
      this.audit.unknownOutcomes.push(`${tlc.tenantId}:${keyOf(tlc)} ${reason}`);
      return "Unknown" as const;
    }
    if (stored.state !== "Fulfilled") {
      stored.state = "Fulfilled";
      this.preimages.set(preimageKey(stored.tenantId, stored.paymentHash), preimage);
      this.audit.logicalTransitions.push(`${stored.tenantId}:${keyOf(stored)} -> Fulfilled`);
    }
    return "Fulfilled" as const;
  }

  canGarbageCollect(tenantId: string, paymentHash: string) {
    const siblings = [...this.tlcs.values()].filter((tlc) => tlc.tenantId === tenantId && sameFullHash(tlc.paymentHash, paymentHash));
    const canDelete = siblings.length > 0 && siblings.every((tlc) => tlc.state === "Fulfilled" && (this.proofs.get(`${tenantId}:${keyOf(tlc)}`)?.length === 1) && !this.proofs.get(`${tenantId}:${keyOf(tlc)}`)?.[0].legacyNoPreimage);
    if (!canDelete) this.audit.retainedPreimages.push(`${tenantId}:${paymentHash}`);
    return canDelete;
  }
}

function main() {
  const store = new TenantProofStore();
  const sharedHash = hashPreimage("retained-preimage", "sha256");
  const tenantASiblings: Tlc[] = [
    { tenantId: "tenant-a", nodeId: "node-a", channelId: "channel-a-b", direction: "offered", tlcId: 7, paymentHash: sharedHash, hashAlgorithm: "sha256", state: "Pending" },
    { tenantId: "tenant-a", nodeId: "node-a", channelId: "channel-a-b", direction: "offered", tlcId: 8, paymentHash: sharedHash, hashAlgorithm: "sha256", state: "Pending" },
  ];
  const tenantB: Tlc = { tenantId: "tenant-b", nodeId: "node-a", channelId: "channel-a-b", direction: "offered", tlcId: 7, paymentHash: sharedHash, hashAlgorithm: "sha256", state: "Pending" };
  for (const tlc of [...tenantASiblings, tenantB]) store.register(tlc);

  printSection("1. Exact tenant-scoped proofs and idempotent observations");
  const proofA7: Proof = { ...tenantASiblings[0], txObservationId: "0xtx-a:0", paymentHash: sharedHash };
  console.log(`first tx observation accepted:     ${store.observe(proofA7)}`);
  console.log(`duplicate tx observation accepted: ${store.observe(proofA7)}`);
  assert(!store.observe(proofA7), "Duplicate tx observations must not create another proof or transition");
  assert(store.resolve(tenantASiblings[0], "tenant-a", "retained-preimage") === "Fulfilled", "An exact tenant-scoped proof may resolve its TLC");
  const lateProof: Proof = { ...proofA7, txObservationId: "0xtx-a:late" };
  assert(!store.observe(lateProof), "A late distinct proof after fulfillment must be quarantined instead of becoming another accepted candidate");
  assert(tenantASiblings[0].state === "Fulfilled" && store.audit.logicalTransitions.filter((row) => row.includes("offered:7 -> Fulfilled")).length === 1, "Late proof evidence must not alter the authoritative fulfilled state or transition");
  const invalidHash = hashPreimage("correct-but-not-supplied", "sha256");
  const invalidPreimageTlc: Tlc = { tenantId: "tenant-a", nodeId: "node-a", channelId: "invalid-preimage", direction: "offered", tlcId: 1, paymentHash: invalidHash, hashAlgorithm: "sha256", state: "Pending" };
  store.register(invalidPreimageTlc);
  store.observe({ ...invalidPreimageTlc, txObservationId: "0xtx-invalid:0", paymentHash: invalidHash });
  assert(store.resolve(invalidPreimageTlc, "tenant-a", "not-the-committed-preimage") === "Unknown", "An invalid preimage must remain Unknown and must not persist or mutate TLC state");
  assert(invalidPreimageTlc.state === "Pending" && !store.preimages.has(preimageKey("tenant-a", invalidHash)), "Rejected invalid preimages must mutate neither TLC nor preimage store");
  assert(!store.canGarbageCollect("tenant-a", sharedHash), "The preimage must remain while a same-hash sibling lacks an exact proof");

  printSection("2. Tenant isolation and same-hash siblings");
  console.log(`tenant A proof resolves tenant B: ${store.resolve(tenantB, "tenant-a", "retained-preimage")}`);
  assert(tenantB.state === "Pending", "Tenant A cannot mutate tenant B's TLC");
  assert(store.observe({ ...tenantB, txObservationId: proofA7.txObservationId, paymentHash: sharedHash }), "The same tx ID must be independently observable for another tenant");
  const proofA8: Proof = { ...tenantASiblings[1], txObservationId: "0xtx-a:1", paymentHash: sharedHash };
  store.observe(proofA8);
  assert(store.resolve(tenantASiblings[1], "tenant-a", "retained-preimage") === "Fulfilled", "Each same-hash sibling needs its own exact proof");
  assert(store.resolve(tenantASiblings[0], "tenant-a", "retained-preimage") === "Fulfilled", "Repeated accepted resolution must remain idempotent");
  assert(store.audit.logicalTransitions.filter((row) => row.includes("offered:7 -> Fulfilled")).length === 1, "Repeated resolution must record one logical transition");

  const conflict: Tlc = { tenantId: "tenant-a", nodeId: "node-a", channelId: "conflict-channel", direction: "received", tlcId: 4, paymentHash: sharedHash, hashAlgorithm: "sha256", state: "Pending" };
  store.register(conflict);
  store.observe({ ...conflict, txObservationId: "0xconflict:0", paymentHash: sharedHash });
  store.observe({ ...conflict, txObservationId: "0xconflict:1", paymentHash: sharedHash });
  assert(store.resolve(conflict, "tenant-a", "retained-preimage") === "Unknown" && conflict.state === "Pending", "Conflicting distinct exact-proof observations must remain ambiguous without mutation");

  printSection("3. Legacy no-preimage proof stays readable and Unknown");
  const legacyTlc: Tlc = { tenantId: "tenant-a", nodeId: "node-a", channelId: "legacy-channel", direction: "received", tlcId: 3, paymentHash: "22".repeat(32), hashAlgorithm: "sha256", state: "Pending" };
  store.register(legacyTlc);
  const legacyProof: Proof = { ...legacyTlc, txObservationId: "0xlegacy:0", legacyNoPreimage: true };
  store.observe(legacyProof);
  console.log(`legacy result: ${store.resolve(legacyTlc, "tenant-a", "not-used")}`);
  assert(legacyTlc.state === "Pending", "Legacy no-preimage evidence must return Unknown without mutating its TLC");
  assert(!store.canGarbageCollect("tenant-a", legacyTlc.paymentHash), "Legacy no-preimage proof cannot trigger preimage garbage collection");

  printSection("4. Final audit");
  console.log("accepted proofs:"); for (const row of store.audit.acceptedProofs) console.log(`  - ${row}`);
  console.log("rejected evidence:"); for (const row of store.audit.rejectedEvidence) console.log(`  - ${row}`);
  console.log("logical state transitions:"); for (const row of store.audit.logicalTransitions) console.log(`  - ${row}`);
  console.log("retained preimages:"); for (const row of store.audit.retainedPreimages) console.log(`  - ${row}`);
  console.log("unknown outcomes:"); for (const row of store.audit.unknownOutcomes) console.log(`  - ${row}`);
  assert(store.audit.acceptedProofs.length === 7, "Audit must retain tenant-scoped, invalid, conflicting, and legacy proof observations");
  assert(store.audit.rejectedEvidence.length >= 2 && store.audit.unknownOutcomes.length >= 2, "Audit must retain tenant and legacy rejections as Unknown outcomes");

  printSection("5. Boundary");
  console.log("Verified: Fiber v0.9.0 includes force-close TLC settlement and recovery improvements.");
  console.log("Teaching model: this exact proof store, retention policy, and audit are deterministic local application logic.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("52-idempotent-replay-and-retention failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
