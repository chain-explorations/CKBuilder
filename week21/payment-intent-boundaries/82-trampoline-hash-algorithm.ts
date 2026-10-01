import assert from "node:assert/strict";

type HashAlgorithm = "ckb_hash" | "sha256";
type UpstreamTlc = { id: string; paymentHash: string; hashAlgorithm: HashAlgorithm };
type InnerPayload = { paymentHash: string; hashAlgorithm?: HashAlgorithm };

type ForwardDecision =
  | { accepted: true; downstreamPaymentId: string }
  | { accepted: false; error: "InvalidOnionPayload"; reason: string };

function validateTrampolineBoundary(upstream: UpstreamTlc, inner: InnerPayload): ForwardDecision {
  if (!inner.hashAlgorithm) {
    return { accepted: false, error: "InvalidOnionPayload", reason: "inner algorithm is absent" };
  }
  if (inner.hashAlgorithm !== upstream.hashAlgorithm) {
    return { accepted: false, error: "InvalidOnionPayload", reason: "hash algorithms differ" };
  }
  if (inner.paymentHash !== upstream.paymentHash) {
    return { accepted: false, error: "InvalidOnionPayload", reason: "payment hashes differ" };
  }
  return { accepted: true, downstreamPaymentId: `trampoline:${upstream.id}` };
}

const incoming: UpstreamTlc = { id: "received:42", paymentHash: "0xfull-hash", hashAlgorithm: "ckb_hash" };
const accepted = validateTrampolineBoundary(incoming, {
  paymentHash: "0xfull-hash",
  hashAlgorithm: "ckb_hash",
});
assert.deepEqual(accepted, { accepted: true, downstreamPaymentId: "trampoline:received:42" });

const mismatch = validateTrampolineBoundary(incoming, {
  paymentHash: "0xfull-hash",
  hashAlgorithm: "sha256",
});
assert.deepEqual(mismatch, {
  accepted: false,
  error: "InvalidOnionPayload",
  reason: "hash algorithms differ",
});

const missing = validateTrampolineBoundary(incoming, { paymentHash: "0xfull-hash" });
assert.equal(missing.accepted, false);

const lookalike = validateTrampolineBoundary(incoming, {
  paymentHash: "0xfull-hash-but-not-the-same",
  hashAlgorithm: "ckb_hash",
});
assert.equal(lookalike.accepted, false);

console.log("Exercise 82 — trampoline hash-algorithm boundary");
console.table([
  { case: "matching full intent", accepted: accepted.accepted },
  { case: "algorithm mismatch", accepted: mismatch.accepted },
  { case: "algorithm absent", accepted: missing.accepted },
  { case: "hash lookalike", accepted: lookalike.accepted },
]);
console.log("PASS: downstream payment creation requires one unambiguous hash contract");
