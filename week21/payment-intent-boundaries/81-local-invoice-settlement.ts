import assert from "node:assert/strict";

type PaymentRole = "local" | "forwarded";
type PaymentStatus = "inflight" | "success";
type InvoiceStatus = "open" | "paid";

type Payment = {
  id: string;
  paymentHash: string;
  role: PaymentRole;
  status: PaymentStatus;
};

type Invoice = { paymentHash: string; status: InvoiceStatus };
type Settlement = { paymentId: string; paymentHash: string; preimageValid: boolean };

function settleLocalPayment(
  payment: Payment,
  invoice: Invoice,
  evidence: Settlement,
): { accepted: boolean; reason: string } {
  if (payment.role !== "local") return { accepted: false, reason: "forwarded TLC has no local invoice authority" };
  if (evidence.paymentId !== payment.id) return { accepted: false, reason: "payment session mismatch" };
  if (evidence.paymentHash !== payment.paymentHash || evidence.paymentHash !== invoice.paymentHash) {
    return { accepted: false, reason: "payment hash mismatch" };
  }
  if (!evidence.preimageValid) return { accepted: false, reason: "invalid preimage" };

  payment.status = "success";
  invoice.status = "paid";
  return { accepted: true, reason: "correlated local payment settled" };
}

const local: Payment = { id: "pay-local-7", paymentHash: "0xhash-a", role: "local", status: "inflight" };
const localInvoice: Invoice = { paymentHash: "0xhash-a", status: "open" };
assert.equal(
  settleLocalPayment(local, localInvoice, {
    paymentId: "pay-local-7",
    paymentHash: "0xhash-a",
    preimageValid: true,
  }).accepted,
  true,
);
assert.equal(local.status, "success");
assert.equal(localInvoice.status, "paid");

const forwarded: Payment = {
  id: "forward-hop-4",
  paymentHash: "0xshared-hash",
  role: "forwarded",
  status: "inflight",
};
const unrelatedInvoice: Invoice = { paymentHash: "0xshared-hash", status: "open" };
assert.equal(
  settleLocalPayment(forwarded, unrelatedInvoice, {
    paymentId: "forward-hop-4",
    paymentHash: "0xshared-hash",
    preimageValid: true,
  }).reason,
  "forwarded TLC has no local invoice authority",
);
assert.equal(forwarded.status, "inflight");
assert.equal(unrelatedInvoice.status, "open");

const ambiguous: Payment = { id: "pay-local-8", paymentHash: "0xhash-b", role: "local", status: "inflight" };
const ambiguousInvoice: Invoice = { paymentHash: "0xhash-b", status: "open" };
assert.equal(
  settleLocalPayment(ambiguous, ambiguousInvoice, {
    paymentId: "another-session",
    paymentHash: "0xhash-b",
    preimageValid: true,
  }).accepted,
  false,
);
assert.equal(ambiguous.status, "inflight");
assert.equal(ambiguousInvoice.status, "open");

console.log("Exercise 81 — local invoice settlement");
console.table([
  { case: "correlated local payment", payment: local.status, invoice: localInvoice.status },
  { case: "forwarded same-hash TLC", payment: forwarded.status, invoice: unrelatedInvoice.status },
  { case: "wrong local session", payment: ambiguous.status, invoice: ambiguousInvoice.status },
]);
console.log("PASS: only an exact local payment session can mutate its invoice");
