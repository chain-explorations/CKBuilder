// Lesson 63 - Buffered Offline Delivery
// Hosted TLC buffering is future/experimental Fiber direction described in
// issue #1625. It is not a released v0.9.0 capability or an internal balance.
import { createHash } from "node:crypto";
type Registration = { tenantId: string; privateChannelId: string; paymentHash: string; amount: number; asset: string; expiresAt: number; bufferDuration: number };
type IncomingTlc = { incomingChannelId: string; direction: "received"; tlcId: number; paymentHash: string; amount: number; asset: string; expiresAt: number };
type DeliveryState = "Deferred" | "Dispatching" | "InFlight" | "SettlingUpstream" | "Succeeded" | "Failed";
type Delivery = { key: string; tenantId: string; privateChannelId: string; tlc: IncomingTlc; deadline: number; state: DeliveryState; downstreamPaymentId?: string; outcome?: string };
type Admission = { status: "Admitted" | "Duplicate" | "Rejected"; reason: string; delivery?: Delivery };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function hash(preimage: string) { return createHash("sha256").update(preimage).digest("hex"); }
function canonicalHash(value: string) { return /^[0-9a-fA-F]{64}$/.test(value); }
function deliveryKey(tlc: IncomingTlc) { return `${tlc.incomingChannelId}:${tlc.direction}:${tlc.tlcId}`; }

class DeliveryManager {
  readonly registrations: Registration[] = [];
  readonly deliveries = new Map<string, Delivery>();
  readonly sideEffects: string[] = [];
  private succeededHashes = new Set<string>();
  private channelOwners = new Map<string, string>();
  readonly globalQuota: number; readonly tenantQuota: number; readonly operatorMaxBuffer: number; readonly downstreamDelta: number; readonly safetyMargin: number;
  constructor(globalQuota: number, tenantQuota: number, operatorMaxBuffer: number, downstreamDelta: number, safetyMargin: number) { this.globalQuota = globalQuota; this.tenantQuota = tenantQuota; this.operatorMaxBuffer = operatorMaxBuffer; this.downstreamDelta = downstreamDelta; this.safetyMargin = safetyMargin; }
  bindPrivateChannel(tenantId: string, channelId: string) { const owner = this.channelOwners.get(channelId); if (owner && owner !== tenantId) return false; this.channelOwners.set(channelId, tenantId); return true; }
  register(registration: Registration) { this.registrations.push(registration); }
  admit(tlc: IncomingTlc, now: number): Admission {
    const key = deliveryKey(tlc); if (this.deliveries.has(key)) return { status: "Duplicate", reason: "exact incoming TLC already recorded", delivery: this.deliveries.get(key) };
    if (!canonicalHash(tlc.paymentHash)) return { status: "Rejected", reason: "payment hash must be a canonical 32-byte hex value" };
    const matches = this.registrations.filter((item) => canonicalHash(item.paymentHash) && item.paymentHash.toLowerCase() === tlc.paymentHash.toLowerCase() && item.amount === tlc.amount && item.asset === tlc.asset && item.expiresAt > now);
    if (matches.length !== 1) return { status: "Rejected", reason: matches.length === 0 ? "no exact active registration" : "ambiguous payment-hash registration" };
    const registration = matches[0];
    if (this.channelOwners.get(registration.privateChannelId) !== registration.tenantId) return { status: "Rejected", reason: "registered private channel is not owned by tenant" };
    if (this.succeededHashes.has(`${registration.tenantId}:${tlc.paymentHash.toLowerCase()}`)) return { status: "Rejected", reason: "invoice already succeeded" };
    const pending = [...this.deliveries.values()].filter((item) => !["Succeeded", "Failed"].includes(item.state));
    if (pending.length >= this.globalQuota || pending.filter((item) => item.tenantId === registration.tenantId).length >= this.tenantQuota) return { status: "Rejected", reason: "hosted delivery quota exhausted" };
    const deadline = Math.min(now + Math.min(registration.bufferDuration, this.operatorMaxBuffer), registration.expiresAt, tlc.expiresAt - this.downstreamDelta - this.safetyMargin);
    if (deadline <= now) return { status: "Rejected", reason: "no safe upstream settlement window" };
    const delivery: Delivery = { key, tenantId: registration.tenantId, privateChannelId: registration.privateChannelId, tlc: structuredClone(tlc), deadline, state: "Deferred" };
    this.deliveries.set(key, delivery); return { status: "Admitted", reason: "persisted before dispatch", delivery };
  }
  dispatch(key: string, readyTenantId: string | undefined, readyChannelId: string | undefined, now: number) {
    const delivery = this.deliveries.get(key); if (!delivery || delivery.state !== "Deferred" || now >= delivery.deadline || readyTenantId !== delivery.tenantId || readyChannelId !== delivery.privateChannelId || this.channelOwners.get(readyChannelId) !== readyTenantId) return false;
    delivery.state = "Dispatching"; delivery.downstreamPaymentId = `hosted:${key}`; this.sideEffects.push(`create:${delivery.downstreamPaymentId}`); delivery.state = "InFlight"; return true;
  }
  settle(key: string, preimage: string, now: number) {
    const delivery = this.deliveries.get(key); if (!delivery || delivery.state !== "InFlight") return false;
    if (now >= delivery.deadline) { delivery.state = "Failed"; delivery.outcome = "deadline exhausted"; this.sideEffects.push(`fail-upstream:${key}`); return false; }
    if (hash(preimage).toLowerCase() !== delivery.tlc.paymentHash.toLowerCase()) return false;
    delivery.state = "SettlingUpstream"; this.sideEffects.push(`fulfill-upstream:${key}`); delivery.state = "Succeeded"; delivery.outcome = "preimage propagated"; this.succeededHashes.add(`${delivery.tenantId}:${delivery.tlc.paymentHash.toLowerCase()}`); return true;
  }
  expire(key: string, now: number) { const delivery = this.deliveries.get(key); if (!delivery || ["Succeeded", "Failed"].includes(delivery.state) || now < delivery.deadline) return false; delivery.state = "Failed"; delivery.outcome = "deadline exhausted"; this.sideEffects.push(`fail-upstream:${key}`); return true; }
  recover(now: number) { return [...this.deliveries.values()].filter((item) => !["Succeeded", "Failed"].includes(item.state)).map((item) => ({ key: item.key, action: now >= item.deadline ? "fail-upstream-deadline" : item.state === "Deferred" ? "reschedule" : item.state === "Dispatching" ? "find-downstream-before-create" : item.state === "InFlight" ? "observe-downstream" : "retry-upstream-settlement" })); }
}

function main() {
  const manager = new DeliveryManager(3, 2, 100, 10, 5);
  const preimage = "tenant-a-preimage"; const paymentHash = hash(preimage);
  manager.bindPrivateChannel("tenant-a", "private-a");
  manager.register({ tenantId: "tenant-a", privateChannelId: "private-a", paymentHash, amount: 100, asset: "CKB", expiresAt: 180, bufferDuration: 80 });
  const tlc: IncomingTlc = { incomingChannelId: "payer-public", direction: "received", tlcId: 7, paymentHash, amount: 100, asset: "CKB", expiresAt: 160 };
  section("1. Persist an exact delivery while tenant is offline");
  const admitted = manager.admit(tlc, 100);
  assert(admitted.status === "Admitted" && admitted.delivery?.state === "Deferred", "Exact registered TLC must be durable before dispatch");
  assert(admitted.delivery?.deadline === 145, "Deadline must keep downstream delta and upstream safety margin");
  assert(!manager.dispatch(deliveryKey(tlc), undefined, undefined, 110) && manager.sideEffects.length === 0, "Offline tenant keeps upstream pending without creating an internal credit or downstream payment");
  assert(manager.admit(tlc, 100).status === "Duplicate", "Exact incoming channel/TLC replay must be idempotent");

  section("2. Readiness permits one downstream payment, then exact fulfillment");
  assert(!manager.dispatch(deliveryKey(tlc), "tenant-b", "private-a", 110), "Readiness from another tenant must not dispatch");
  assert(!manager.dispatch(deliveryKey(tlc), "tenant-a", "private-b", 110), "Readiness for another channel must not dispatch");
  assert(manager.dispatch(deliveryKey(tlc), "tenant-a", "private-a", 110), "Exact ready runtime/channel/signer permits dispatch");
  assert(!manager.dispatch(deliveryKey(tlc), "tenant-a", "private-a", 110), "Repeated readiness must not create another downstream payment");
  assert(!manager.settle(deliveryKey(tlc), "wrong", 120), "Wrong preimage must not fulfill upstream");
  assert(manager.settle(deliveryKey(tlc), preimage, 120), "Downstream success with the full preimage may fulfill the exact upstream TLC");
  assert(manager.deliveries.get(deliveryKey(tlc))?.state === "Succeeded", "Delivery becomes final only after upstream settlement");
  const late = new DeliveryManager(1, 1, 100, 10, 5);
  late.bindPrivateChannel("tenant-a", "late-private");
  late.register({ tenantId: "tenant-a", privateChannelId: "late-private", paymentHash, amount: 100, asset: "CKB", expiresAt: 180, bufferDuration: 80 });
  const lateTlc = { ...tlc, incomingChannelId: "late-payer", tlcId: 70 };
  const lateDelivery = late.admit(lateTlc, 100).delivery!;
  assert(late.dispatch(lateDelivery.key, "tenant-a", "late-private", 110), "Late fixture must reach InFlight before its deadline");
  assert(!late.settle(lateDelivery.key, preimage, lateDelivery.deadline), "A downstream result at or after the safety deadline must not fulfill upstream");
  assert(late.deliveries.get(lateDelivery.key)?.state === "Failed", "Late success must fail the exact upstream TLC instead");

  section("3. Admission rejects ambiguity, mismatch, unsafe time, and quota overflow");
  assert(manager.admit({ ...tlc, tlcId: 8, amount: 101 }, 100).status === "Rejected", "Amount mismatch must reject");
  assert(manager.admit({ ...tlc, tlcId: 80, paymentHash: "zz" }, 100).status === "Rejected", "Malformed hashes must not enter the secondary index");
  manager.register({ tenantId: "tenant-b", privateChannelId: "private-b", paymentHash: "22".repeat(32), amount: 50, asset: "CKB", expiresAt: 180, bufferDuration: 80 });
  manager.register({ tenantId: "tenant-c", privateChannelId: "private-c", paymentHash: "22".repeat(32), amount: 50, asset: "CKB", expiresAt: 180, bufferDuration: 80 });
  assert(manager.admit({ ...tlc, tlcId: 9, paymentHash: "22".repeat(32), amount: 50 }, 100).status === "Rejected", "Same-hash registrations for multiple tenants must remain ambiguous");
  const shortHash = hash("short"); manager.register({ tenantId: "tenant-b", privateChannelId: "private-b", paymentHash: shortHash, amount: 10, asset: "CKB", expiresAt: 180, bufferDuration: 80 });
  manager.bindPrivateChannel("tenant-b", "private-b");
  assert(manager.admit({ ...tlc, tlcId: 10, paymentHash: shortHash, amount: 10, expiresAt: 112 }, 100).status === "Rejected", "No safe expiry window must fail immediately");
  const quota = new DeliveryManager(1, 1, 100, 10, 5);
  const q1 = hash("quota-1"), q2 = hash("quota-2");
  quota.register({ tenantId: "tenant-q1", privateChannelId: "q1", paymentHash: q1, amount: 1, asset: "CKB", expiresAt: 200, bufferDuration: 50 });
  quota.register({ tenantId: "tenant-q2", privateChannelId: "q2", paymentHash: q2, amount: 1, asset: "CKB", expiresAt: 200, bufferDuration: 50 });
  quota.bindPrivateChannel("tenant-q1", "q1"); quota.bindPrivateChannel("tenant-q2", "q2");
  assert(quota.admit({ ...tlc, incomingChannelId: "q-in-1", tlcId: 1, paymentHash: q1, amount: 1, expiresAt: 190 }, 100).status === "Admitted", "First global quota slot is admitted");
  assert(quota.admit({ ...tlc, incomingChannelId: "q-in-2", tlcId: 2, paymentHash: q2, amount: 1, expiresAt: 190 }, 100).status === "Rejected", "Global hosted quota must reject additional work without affecting ordinary forwarding");

  section("4. Non-final states have explicit recovery actions");
  const pendingHash = hash("pending"); manager.register({ tenantId: "tenant-b", privateChannelId: "private-b", paymentHash: pendingHash, amount: 12, asset: "CKB", expiresAt: 220, bufferDuration: 80 });
  const pending = manager.admit({ ...tlc, tlcId: 11, paymentHash: pendingHash, amount: 12, expiresAt: 210 }, 100).delivery!;
  assert(manager.recover(120).some((item) => item.key === pending.key && item.action === "reschedule"), "Deferred delivery must recover from its persisted phase");
  const crashFixtures: Delivery[] = [
    { ...structuredClone(pending), key: "crash-dispatching", state: "Dispatching" },
    { ...structuredClone(pending), key: "crash-inflight", state: "InFlight", downstreamPaymentId: "existing-payment" },
    { ...structuredClone(pending), key: "crash-settling", state: "SettlingUpstream", downstreamPaymentId: "finished-payment" },
  ];
  for (const fixture of crashFixtures) manager.deliveries.set(fixture.key, fixture);
  const recovery = manager.recover(120);
  assert(recovery.find((item) => item.key === "crash-dispatching")?.action === "find-downstream-before-create", "Dispatching recovery must search before creating a duplicate payment");
  assert(recovery.find((item) => item.key === "crash-inflight")?.action === "observe-downstream", "InFlight recovery resumes observation");
  assert(recovery.find((item) => item.key === "crash-settling")?.action === "retry-upstream-settlement", "Settling recovery retries the idempotent upstream operation");
  assert(manager.recover(pending.deadline).filter((item) => item.key.startsWith("crash-")).every((item) => item.action === "fail-upstream-deadline"), "Every expired non-final crash phase must stop downstream progress and fail upstream safely");
  assert(manager.expire(pending.key, pending.deadline), "Deadline expiry must explicitly fail the upstream TLC");
  console.log(manager.sideEffects.join("\n"));

  section("5. Boundary");
  console.log("Design/POC direction: durable TLC buffering bridges Public T to an offline hosted tenant.");
  console.log("Not a balance: value succeeds only through private-channel state and upstream preimage propagation.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
