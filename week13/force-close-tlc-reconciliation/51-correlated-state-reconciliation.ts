// Lesson 51 - Correlated State Reconciliation
//
// Simplified teaching model: these are application records that correlate
// decoded proof evidence. They do not replace CKB script validation.

import { createHash, timingSafeEqual } from "node:crypto";

type HashAlgorithm = "sha256";
type ReconciliationState = "Pending" | "Fulfilled" | "Unknown";
type TlcRecord = { tenantId: string; sessionId: string; tlcKey: string; channelId: string; paymentHash: string; hashAlgorithm: HashAlgorithm; proofId: string; state: ReconciliationState };
type ChannelRecord = { tenantId: string; channelId: string; state: "force-closing" | "settling" | "settled" };
type PaymentRecord = { tenantId: string; sessionId: string; paymentHash: string; state: ReconciliationState };
type InvoiceRecord = { tenantId: string; sessionId: string; paymentHash: string; state: ReconciliationState };
type CchRecord = { tenantId: string; sessionId: string; paymentHash: string; state: "OutgoingInFlight" | "OutgoingSuccess"; note: string };
type ProofObservation = { tenantId: string; sessionId: string; tlcKey: string; channelId: string; paymentHash: string; hashAlgorithm: HashAlgorithm; proofId?: string; preimage?: string };

function printSection(title: string) {
  console.log(`\n${title}`);
  console.log(`${"=".repeat(title.length)}`);
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function hashPreimage(preimage: string, algorithm: HashAlgorithm) {
  return createHash(algorithm).update(preimage).digest("hex");
}

function sameFullHash(left: string, right: string) {
  if (!/^[0-9a-fA-F]{64}$/.test(left) || !/^[0-9a-fA-F]{64}$/.test(right)) return false;
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === 32 && b.length === 32 && timingSafeEqual(a, b);
}

class ReconciliationStore {
  readonly tlcs = new Map<string, TlcRecord>();
  readonly channels = new Map<string, ChannelRecord>();
  readonly payments = new Map<string, PaymentRecord>();
  readonly invoices = new Map<string, InvoiceRecord>();
  readonly cch = new Map<string, CchRecord>();
  readonly preimages = new Map<string, string>();

  private key(...parts: string[]) {
    return parts.join(":");
  }

  add(tlc: TlcRecord, channel: ChannelRecord, payment: PaymentRecord, invoice: InvoiceRecord, cch?: CchRecord) {
    this.tlcs.set(this.key(tlc.tenantId, tlc.sessionId, tlc.tlcKey), tlc);
    this.channels.set(this.key(channel.tenantId, channel.channelId), channel);
    this.payments.set(this.key(payment.tenantId, payment.sessionId), payment);
    this.invoices.set(this.key(invoice.tenantId, invoice.sessionId), invoice);
    if (cch) this.cch.set(this.key(cch.tenantId, cch.sessionId), cch);
  }

  reconcile(observation: ProofObservation): ReconciliationState {
    const tlc = this.tlcs.get(this.key(observation.tenantId, observation.sessionId, observation.tlcKey));
    const payment = this.payments.get(this.key(observation.tenantId, observation.sessionId));
    const invoice = this.invoices.get(this.key(observation.tenantId, observation.sessionId));
    const channel = this.channels.get(this.key(observation.tenantId, observation.channelId));
    const cch = this.cch.get(this.key(observation.tenantId, observation.sessionId));
    if (!tlc || !payment || !invoice || !channel || observation.proofId === undefined || observation.preimage === undefined) return "Unknown";
    if (tlc.state !== "Pending" || tlc.channelId !== observation.channelId || !sameFullHash(tlc.paymentHash, observation.paymentHash) || tlc.hashAlgorithm !== observation.hashAlgorithm || tlc.proofId !== observation.proofId) return "Unknown";
    if (payment.tenantId !== observation.tenantId || payment.sessionId !== observation.sessionId || !sameFullHash(payment.paymentHash, tlc.paymentHash) || payment.state !== "Pending") return "Unknown";
    if (invoice.tenantId !== observation.tenantId || invoice.sessionId !== observation.sessionId || !sameFullHash(invoice.paymentHash, tlc.paymentHash) || invoice.state !== "Pending") return "Unknown";
    if (channel.tenantId !== observation.tenantId || channel.channelId !== observation.channelId || channel.state === "settled") return "Unknown";
    if (cch && (cch.tenantId !== observation.tenantId || cch.sessionId !== observation.sessionId || !sameFullHash(cch.paymentHash, tlc.paymentHash) || cch.state !== "OutgoingInFlight")) return "Unknown";
    if (!sameFullHash(hashPreimage(observation.preimage, observation.hashAlgorithm), tlc.paymentHash)) return "Unknown";
    tlc.state = "Fulfilled";
    payment.state = "Fulfilled";
    invoice.state = "Fulfilled";
    channel.state = "settling";
    if (cch) cch.state = "OutgoingSuccess";
    this.preimages.set(this.key(observation.tenantId, observation.sessionId, observation.tlcKey), observation.preimage);
    return "Fulfilled";
  }
}

function main() {
  const store = new ReconciliationStore();
  const preimage = "week-13-complete-preimage";
  const paymentHash = hashPreimage(preimage, "sha256");
  const tlc: TlcRecord = { tenantId: "tenant-red", sessionId: "session-1", tlcKey: "channel-a-b:12:offered:7", channelId: "channel-a-b", paymentHash, hashAlgorithm: "sha256", proofId: "proof-7", state: "Pending" };
  const channel: ChannelRecord = { tenantId: "tenant-red", channelId: "channel-a-b", state: "force-closing" };
  const payment: PaymentRecord = { tenantId: "tenant-red", sessionId: "session-1", paymentHash, state: "Pending" };
  const invoice: InvoiceRecord = { tenantId: "tenant-red", sessionId: "session-1", paymentHash, state: "Pending" };
  const cch: CchRecord = { tenantId: "tenant-red", sessionId: "session-1", paymentHash, state: "OutgoingInFlight", note: "optional CCH context correlated with outgoing payment" };
  store.add(tlc, channel, payment, invoice, cch);

  printSection("1. Exact observation reconciles TLC, channel, payment, and invoice");
  const exact: ProofObservation = { tenantId: tlc.tenantId, sessionId: tlc.sessionId, tlcKey: tlc.tlcKey, channelId: tlc.channelId, paymentHash, hashAlgorithm: "sha256", proofId: tlc.proofId, preimage };
  console.log(`exact result: ${store.reconcile(exact)}`);
  assert(!sameFullHash(paymentHash, `${paymentHash}zz`), "Non-canonical hash suffixes must never compare equal");
  assert(!sameFullHash(paymentHash, paymentHash.slice(0, 63)), "Short or odd-length hashes must never compare equal");
  assert(tlc.state === "Fulfilled" && payment.state === "Fulfilled" && invoice.state === "Fulfilled", "Only an exact correlated observation may transition the linked records");
  assert(store.preimages.get("tenant-red:session-1:channel-a-b:12:offered:7") === preimage, "The ordinary preimage store must persist only the accepted preimage");
  assert(store.cch.get("tenant-red:session-1")?.note.includes("optional"), "Optional CCH context remains a correlated record");
  assert(store.cch.get("tenant-red:session-1")?.state === "OutgoingSuccess", "An exact correlated fulfillment must transition optional CCH context to success");

  const noCchStore = new ReconciliationStore();
  const noCchTlc: TlcRecord = { ...tlc, sessionId: "session-no-cch", tlcKey: "channel-a-b:12:offered:8", proofId: "proof-no-cch", state: "Pending" };
  const noCchPayment: PaymentRecord = { ...payment, sessionId: noCchTlc.sessionId, state: "Pending" };
  const noCchInvoice: InvoiceRecord = { ...invoice, sessionId: noCchTlc.sessionId, state: "Pending" };
  noCchStore.add(noCchTlc, { ...channel, state: "force-closing" }, noCchPayment, noCchInvoice);
  assert(noCchStore.reconcile({ ...exact, sessionId: noCchTlc.sessionId, tlcKey: noCchTlc.tlcKey, proofId: noCchTlc.proofId }) === "Fulfilled", "Generic Fiber reconciliation must still succeed when optional CCH is absent");

  const badCchStore = new ReconciliationStore();
  const badCchTlc: TlcRecord = { ...tlc, sessionId: "session-bad-cch", tlcKey: "channel-a-b:12:offered:9", proofId: "proof-bad-cch", state: "Pending" };
  const badCchPayment: PaymentRecord = { ...payment, sessionId: badCchTlc.sessionId, state: "Pending" };
  const badCchInvoice: InvoiceRecord = { ...invoice, sessionId: badCchTlc.sessionId, state: "Pending" };
  badCchStore.add(badCchTlc, { ...channel, state: "force-closing" }, badCchPayment, badCchInvoice, { ...cch, sessionId: badCchTlc.sessionId, paymentHash: "aa".repeat(32), state: "OutgoingInFlight" });
  assert(badCchStore.reconcile({ ...exact, sessionId: badCchTlc.sessionId, tlcKey: badCchTlc.tlcKey, proofId: badCchTlc.proofId }) === "Unknown", "Mismatched optional CCH must remain Unknown");
  assert(badCchTlc.state === "Pending" && badCchPayment.state === "Pending", "Mismatched optional CCH must mutate nothing");

  printSection("2. Same hash alone does not settle another session");
  const otherTlc: TlcRecord = { ...tlc, sessionId: "session-2", tlcKey: "channel-a-b:12:received:7", proofId: "proof-8", state: "Pending" };
  const otherPayment: PaymentRecord = { ...payment, sessionId: "session-2", state: "Pending" };
  const otherInvoice: InvoiceRecord = { ...invoice, sessionId: "session-2", state: "Pending" };
  store.add(otherTlc, channel, otherPayment, otherInvoice);
  const unrelatedSameHash = { ...exact, sessionId: "session-2", tlcKey: otherTlc.tlcKey, proofId: "proof-7" };
  console.log(`same hash / different session: ${store.reconcile(unrelatedSameHash)}`);
  assert(otherTlc.state === "Pending" && otherPayment.state === "Pending", "An unrelated same-hash preimage must not settle another payment session");

  printSection("3. Missing and mismatched evidence mutates nothing");
  const missingProof = { ...exact, sessionId: "session-2", tlcKey: otherTlc.tlcKey, proofId: undefined };
  const mismatchedProof = { ...exact, sessionId: "session-2", tlcKey: otherTlc.tlcKey, proofId: otherTlc.proofId, paymentHash: hashPreimage("different", "sha256") };
  console.log(`missing proof:    ${store.reconcile(missingProof)}`);
  console.log(`mismatched proof: ${store.reconcile(mismatchedProof)}`);
  assert(store.reconcile(missingProof) === "Unknown", "Missing proof must remain Unknown");
  assert(store.reconcile(mismatchedProof) === "Unknown", "Mismatched full hash must remain Unknown");
  assert(otherTlc.state === "Pending" && otherInvoice.state === "Pending", "Unknown evidence must mutate no target state");
  assert(!store.preimages.has("tenant-red:session-2:channel-a-b:12:received:7"), "Unknown evidence must not persist a preimage");
  otherPayment.paymentHash = "aa".repeat(32);
  const inconsistentRecords = { ...exact, sessionId: "session-2", tlcKey: otherTlc.tlcKey, proofId: otherTlc.proofId };
  assert(store.reconcile(inconsistentRecords) === "Unknown", "Inconsistent payment, invoice, or channel correlation must mutate nothing");
  assert(otherTlc.state === "Pending" && otherPayment.state === "Pending", "Inconsistent linked records must remain unchanged");
  payment.state = "Pending";
  invoice.state = "Pending";
  channel.state = "settled";
  assert(store.reconcile(exact) === "Unknown" && channel.state === "settled", "A settled channel must never regress to settling from reconciliation evidence");

  printSection("4. Boundary");
  console.log("Verified: CKB witnesses are script-visible evidence at the transaction boundary.");
  console.log("Teaching model: correlated records and the ordinary preimage store are local application state.");
}

try {
  main();
  process.exit(0);
} catch (error) {
  console.error("51-correlated-state-reconciliation failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
