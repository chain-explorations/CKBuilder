// Lesson 64 - Mobile To CKB Settlement Synthesis
// This capstone composes the course's invariants into a trace. Hosted LSP and
// remote signing are experimental architecture; CKB settlement is real evidence.
import { createHash } from "node:crypto";
type TraceEvent = { step: number; actor: string; action: string; tenantId?: string; evidence?: string };
type SettlementProof = { tenantId: string; nodePerspective: "tenant"; nodeId: string; channelId: string; direction: "received"; tlcId: number; paymentHash: string; preimage: string; fundingOutPoint: string; commitmentOutPoint: string; settlementTx: string; confirmations: number };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function sha256(value: string) { return createHash("sha256").update(value).digest("hex"); }

class SynthesisTrace {
  readonly events: TraceEvent[] = [];
  private seen = new Set<string>();
  record(key: string, actor: string, action: string, tenantId?: string, evidence?: string) { if (this.seen.has(key)) return false; this.seen.add(key); this.events.push({ step: this.events.length + 1, actor, action, tenantId, evidence }); return true; }
  reconcile(proof: SettlementProof, expected: Omit<SettlementProof, "preimage" | "confirmations">, minimumConfirmations: number) {
    const identityMatches = proof.tenantId === expected.tenantId && proof.nodePerspective === expected.nodePerspective && proof.nodeId === expected.nodeId && proof.channelId === expected.channelId && proof.direction === expected.direction && proof.tlcId === expected.tlcId && proof.paymentHash === expected.paymentHash && proof.fundingOutPoint === expected.fundingOutPoint && proof.commitmentOutPoint === expected.commitmentOutPoint && proof.settlementTx === expected.settlementTx;
    if (!identityMatches || sha256(proof.preimage) !== proof.paymentHash || proof.confirmations < minimumConfirmations) return "Unknown" as const;
    this.record(`settlement:${proof.tenantId}:${proof.channelId}:${proof.direction}:${proof.tlcId}`, "CKB reconciler", "Fulfilled from exact confirmed settlement proof", proof.tenantId, proof.settlementTx);
    return "Fulfilled" as const;
  }
}

function main() {
  const trace = new SynthesisTrace(); const tenantId = "tenant-mobile-a"; const preimage = "mobile-payment-preimage"; const paymentHash = sha256(preimage);
  section("1. Mobile identity enters one tenant namespace");
  assert(trace.record("register:a", "Mobile RootSigner", "sign canonical tenant registration", tenantId), "Registration appears once");
  assert(trace.record("invoice:a", "Hosted tenant", "create signed invoice with Public T trampoline hint", tenantId, paymentHash), "Invoice is tenant-scoped");
  assert(trace.record("upstream:7", "External payer", "send ordinary trampoline TLC to Public T", undefined, "payer-channel:received:7"), "Payer needs no tenant ID on the wire");

  section("2. Offline delivery persists before side effects");
  assert(trace.record("delivery:7", "Delivery manager", "persist Deferred exact incoming TLC", tenantId, "payer-channel:received:7"), "Delivery is durable before dispatch");
  assert(trace.record("hydrate:a", "Tenant supervisor", "hydrate tenant and restore private channel", tenantId), "Cold tenant can reactivate");
  assert(trace.record("sign:19", "Mobile ChannelSigner", "approve typed commitment request", tenantId, "request-19"), "Client-side signer authorizes exact typed state");
  assert(trace.record("downstream:7", "Public T + hosted tenant", "deliver over real private Fiber channel", tenantId, "public-T=offered:7; tenant-node=received:7"), "Delivery records both endpoint perspectives instead of changing direction implicitly");
  assert(trace.record("preimage:7", "Hosted tenant", "return preimage after downstream success", tenantId, paymentHash), "Preimage follows downstream success");
  assert(trace.record("fulfill-upstream:7", "Public T", "fulfill exact upstream TLC", tenantId, "payer-channel:received:7"), "Upstream success follows exact downstream result");
  assert(!trace.record("fulfill-upstream:7", "Public T", "duplicate fulfill", tenantId), "Replayed completion is idempotent");

  section("3. Force-close path still ends at exact CKB evidence");
  const expected = { tenantId, nodePerspective: "tenant" as const, nodeId: "tenant-node", channelId: "private-a", direction: "received" as const, tlcId: 7, paymentHash, fundingOutPoint: "0xfunding:0", commitmentOutPoint: "0xcommitment:0", settlementTx: "0xsettlement" };
  const proof: SettlementProof = { ...expected, preimage, confirmations: 6 };
  assert(trace.reconcile({ ...proof, confirmations: 1 }, expected, 6) === "Unknown", "Insufficient confirmations must not finalize restored state");
  assert(trace.reconcile({ ...proof, tenantId: "tenant-mobile-b" }, expected, 6) === "Unknown", "Another tenant's proof must not transfer");
  assert(trace.reconcile({ ...proof, nodeId: "public-T" }, expected, 6) === "Unknown", "The opposite endpoint's numeric TLC ID must not transfer across node perspective");
  assert(trace.reconcile({ ...proof, tlcId: 8 }, expected, 6) === "Unknown", "A sibling TLC proof must not transfer");
  assert(trace.reconcile({ ...proof, preimage: "wrong" }, expected, 6) === "Unknown", "Mismatched preimage must remain unknown");
  assert(trace.reconcile(proof, expected, 6) === "Fulfilled", "Exact lineage, identity, full hash, preimage, and confirmations complete reconciliation");

  section("4. End-to-end audit");
  for (const event of trace.events) console.log(`${String(event.step).padStart(2, "0")}. ${event.actor}: ${event.action}${event.tenantId ? ` [${event.tenantId}]` : ""}`);
  assert(trace.events.length === 10, "Audit must contain nine off-chain steps and one exact on-chain reconciliation");

  section("5. Boundaries");
  console.log("CKB evidence: funding lineage, settlement transaction, confirmations, and exact TLC proof.");
  console.log("Fiber v0.9.0: settlement/recovery/resilience foundations from Weeks 13-15.");
  console.log("Experimental: hosted tenants, buffered delivery, and remote signer production safety.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
