// Lesson 62 - Typed Remote Signing
// The remote signer is an infrastructure POC in the hosted-LSP design. It is
// not production non-custodial support and has documented release blockers.
import { createHash, generateKeyPairSync, sign, verify, type KeyObject } from "node:crypto";
type RequestBody = { tenantId: string; channelId: string; transition: "add_tlc" | "commitment" | "cooperative_close"; content: string; counter: number };
type SigningRequest = RequestBody & { requestId: string };
type Pending = { request: SigningRequest; publicKey: KeyObject; state: "AwaitingSignature" };
type Receipt = { tenantId: string; requestDigest: string; signatureHash: string; nextMaterial: string };
type SubmitResult = "Applied" | "AlreadyApplied" | "Rejected" | "ConflictingReplay";
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function bytes(body: RequestBody) { return Buffer.from(JSON.stringify({ tenantId: body.tenantId, channelId: body.channelId, transition: body.transition, content: body.content, counter: body.counter })); }
function requestId(body: RequestBody) { return createHash("sha256").update(bytes(body)).digest("hex"); }
function signatureHash(signature: Buffer) { return createHash("sha256").update(signature).digest("hex"); }
function submissionBytes(request: SigningRequest, nextMaterial: string) { return Buffer.concat([bytes(request), Buffer.from(`|next_material=${nextMaterial}`)]); }
function validNextMaterial(request: SigningRequest, value: string) { const match = /^public-nonce:(\d+):([0-9a-f]{64})$/i.exec(value); return !!match && Number(match[1]) === request.counter + 1; }

class ExternalChannelSignerBoundary {
  private pending = new Map<string, Pending>();
  private receipts = new Map<string, Receipt>();
  readonly peerSideEffects: string[] = [];
  request(body: RequestBody, publicKey: KeyObject): SigningRequest { const request = { ...body, requestId: requestId(body) }; const existing = this.pending.get(request.requestId); if (existing) return existing.request; if (!this.receipts.has(request.requestId)) this.pending.set(request.requestId, { request, publicKey, state: "AwaitingSignature" }); return request; }
  submit(tenantId: string, request: SigningRequest, signature: Buffer, nextMaterial: string): SubmitResult {
    const receipt = this.receipts.get(request.requestId);
    const exactRequest = request.requestId === requestId(request);
    if (receipt) return exactRequest && receipt.tenantId === tenantId && receipt.requestDigest === requestId(request) && receipt.signatureHash === signatureHash(signature) && receipt.nextMaterial === nextMaterial ? "AlreadyApplied" : "ConflictingReplay";
    const pending = this.pending.get(request.requestId);
    if (!pending || tenantId !== pending.request.tenantId || !exactRequest || JSON.stringify(request) !== JSON.stringify(pending.request) || !validNextMaterial(request, nextMaterial) || !verify(null, submissionBytes(request, nextMaterial), pending.publicKey, signature)) return "Rejected";
    this.receipts.set(request.requestId, { tenantId, requestDigest: requestId(request), signatureHash: signatureHash(signature), nextMaterial }); this.pending.delete(request.requestId); this.peerSideEffects.push(`resume:${request.channelId}:${request.counter}`); return "Applied";
  }
  status(requestId: string) { return this.pending.has(requestId) ? "SignatureRequired" : this.receipts.has(requestId) ? "Applied" : "Unknown"; }
}

function main() {
  const client = generateKeyPairSync("ed25519");
  const attacker = generateKeyPairSync("ed25519");
  const node = new ExternalChannelSignerBoundary();
  const body: RequestBody = { tenantId: "tenant-a", channelId: "channel-a", transition: "commitment", content: "outputs=alice:60,bob:40;tlcs=offered:7", counter: 19 };
  const request = node.request(body, client.publicKey);
  section("1. Client reviews typed plaintext; node stores no private key");
  assert(node.status(request.requestId) === "SignatureRequired", "Signing boundary must be durable before requesting a signature");
  node.request(body, attacker.publicKey);
  const nextMaterial = `public-nonce:20:${"ab".repeat(32)}`;
  assert(node.submit("tenant-a", request, sign(null, submissionBytes(request, nextMaterial), attacker.privateKey), nextMaterial) === "Rejected", "Duplicate request creation must not replace the first client public-key binding");
  const signature = sign(null, submissionBytes(request, nextMaterial), client.privateKey);
  assert(node.submit("tenant-a", request, signature, nextMaterial) === "Applied", "Exact tenant, request, signed continuation material, and client signature may resume once");
  assert(node.peerSideEffects.length === 1, "Verified application creates one peer side effect");

  section("2. Replays are idempotent and conflicts fail closed");
  assert(node.submit("tenant-a", request, signature, nextMaterial) === "AlreadyApplied", "Identical submission retry must be idempotent");
  assert(node.submit("tenant-a", request, signature, `public-nonce:20:${"cd".repeat(32)}`) === "ConflictingReplay", "Changed continuation material for an applied request must be rejected");
  assert(node.submit("tenant-b", request, signature, nextMaterial) === "ConflictingReplay", "Receipt replay must still verify tenant context");
  const request2 = node.request({ ...body, counter: 20 }, client.publicKey);
  const nextMaterial2 = `public-nonce:21:${"ef".repeat(32)}`;
  const wrongSignature = sign(null, submissionBytes(request2, nextMaterial2), attacker.privateKey);
  assert(node.submit("tenant-a", request2, wrongSignature, nextMaterial2) === "Rejected", "A signature from another key must fail");
  const tampered = { ...request2, content: "outputs=host:100" };
  assert(node.submit("tenant-a", tampered, sign(null, submissionBytes(request2, nextMaterial2), client.privateKey), nextMaterial2) === "Rejected", "Host-mutated typed content must fail request binding");
  assert(node.submit("tenant-b", request2, sign(null, submissionBytes(request2, nextMaterial2), client.privateKey), nextMaterial2) === "Rejected", "Another tenant context must fail");
  assert(node.submit("tenant-a", request2, sign(null, submissionBytes(request2, "garbage"), client.privateKey), "garbage") === "Rejected", "Malformed or counter-mismatched public continuation material must fail closed");
  assert(node.status(request2.requestId) === "SignatureRequired", "Rejected evidence must leave the channel paused; no internal-signer fallback exists");

  section("3. Boundary");
  console.log("POC direction: client owns channel secrets; node persists typed requests and idempotency receipts.");
  console.log("Incomplete: production policy, crash journal, and external-signer watchtower flow remain open work.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
