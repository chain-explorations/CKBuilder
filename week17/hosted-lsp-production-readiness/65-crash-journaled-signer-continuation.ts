// Lesson 65 - Crash-journaled signer continuations
// Hosted remote signing is a post-v0.9.0 POC. This model makes one production
// invariant executable: verified continuation state is durable before peer effects.
import { createHash } from "node:crypto";
type Phase = "Requested" | "Verified" | "ContinuationDurable" | "TransitionApplied" | "EffectQueued" | "EffectSent";
type Request = { tenantId: string; channelId: string; requestId: string; counter: number; typedIntent: string; nextMaterial: string };
type Journal = { request: Request; digest: string; signature?: string; phase: Phase };
type Disk = { journals: Map<string, Journal>; channelCounters: Map<string, number>; outbox: Map<string, string> };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function digest(request: Request) { return createHash("sha256").update(JSON.stringify(request)).digest("hex"); }
function keyOf(request: Request) { return `${request.tenantId}:${request.channelId}:${request.requestId}`; }
function channelKey(request: Request) { return `${request.tenantId}:${request.channelId}`; }
function cloneDisk(disk: Disk): Disk { return { journals: new Map([...disk.journals].map(([k,v]) => [k, structuredClone(v)])), channelCounters: new Map(disk.channelCounters), outbox: new Map(disk.outbox) }; }
class PeerReceiver {
  readonly receipts = new Set<string>(); readonly emitted: string[] = [];
  accept(idempotencyKey: string, effect: string) { if (this.receipts.has(idempotencyKey)) return "Duplicate"; this.receipts.add(idempotencyKey); this.emitted.push(effect); return "Accepted"; }
}
class Coordinator {
  readonly disk: Disk; readonly peer: PeerReceiver;
  constructor(disk: Disk, peer: PeerReceiver) { this.disk = disk; this.peer = peer; }
  resume(request: Request, signature: string, crashAfter?: Phase | "PeerAccepted") {
    const key = keyOf(request); const requestDigest = digest(request); let journal = this.disk.journals.get(key);
    if (journal && journal.digest !== requestDigest) return "Conflict";
    if (!journal) { journal = { request: structuredClone(request), digest: requestDigest, phase: "Requested" }; this.disk.journals.set(key, journal); }
    if (journal.phase !== "Requested" && journal.signature !== signature) return "Conflict";
    const checkpoint = (phase: Phase) => { journal!.phase = phase; if (crashAfter === phase) throw new Error(`crash:${phase}`); };
    if (journal.phase === "Requested") {
      if (signature !== `sig:${requestDigest}` || !/^public-nonce:\d+:[0-9a-f]{64}$/.test(request.nextMaterial)) return "Rejected";
      journal.signature = signature;
      checkpoint("Verified");
    }
    if (journal.phase === "Verified") checkpoint("ContinuationDurable");
    if (journal.phase === "ContinuationDurable") {
      const channel = channelKey(request); const current = this.disk.channelCounters.get(channel) ?? 0;
      if (current !== request.counter - 1) return "CounterConflict";
      this.disk.channelCounters.set(channel, request.counter); checkpoint("TransitionApplied");
    }
    if (journal.phase === "TransitionApplied") { this.disk.outbox.set(key, `peer-update:${key}:${request.counter}`); checkpoint("EffectQueued"); }
    if (journal.phase === "EffectQueued") {
      const effect = this.disk.outbox.get(key)!;
      this.peer.accept(key, effect);
      if (crashAfter === "PeerAccepted") throw new Error("crash:PeerAccepted");
      checkpoint("EffectSent");
    }
    return journal.phase === "EffectSent" ? "Applied" : "Pending";
  }
}
function main() {
  const empty = (): Disk => ({ journals: new Map(), channelCounters: new Map(), outbox: new Map() });
  const request: Request = { tenantId: "tenant-a", channelId: "channel-1", requestId: "req-1", counter: 1, typedIntent: "add received TLC 7", nextMaterial: `public-nonce:2:${"ab".repeat(32)}` };
  const signature = `sig:${digest(request)}`;
  section("1. Crash every durable boundary, then resume exactly once");
  for (const phase of ["Verified", "ContinuationDurable", "TransitionApplied", "EffectQueued", "PeerAccepted"] as const) {
    let disk = empty(); const peer = new PeerReceiver(); const first = new Coordinator(disk, peer);
    try { first.resume(request, signature, phase); } catch (error) { assert(String(error).includes(`crash:${phase}`), `Expected injected crash after ${phase}`); }
    disk = cloneDisk(disk); const restarted = new Coordinator(disk, peer);
    assert(restarted.resume(request, signature) === "Applied", `Restart must finish from ${phase}`);
    assert(restarted.resume(request, signature) === "Applied", "Identical replay must be idempotent");
    assert(disk.channelCounters.get("tenant-a:channel-1") === 1, "Transition applies once");
    assert(peer.emitted.length === 1 && peer.receipts.has(keyOf(request)), "Receiver idempotency key makes peer effect observable once");
  }
  section("2. Exact identity and signed continuation fail closed");
  const disk = empty(); const coordinator = new Coordinator(disk, new PeerReceiver());
  assert(coordinator.resume(request, "wrong") === "Rejected", "Unverified signature cannot advance");
  const malformed = { ...request, requestId: "bad-material", nextMaterial: "opaque" };
  assert(coordinator.resume(malformed, `sig:${digest(malformed)}`) === "Rejected", "Malformed continuation material is rejected");
  assert(coordinator.resume(request, signature) === "Applied", "A bad submission cannot poison the node-issued pending request");
  assert(coordinator.resume({ ...request, typedIntent: "steal balance" }, `sig:${digest({ ...request, typedIntent: "steal balance" })}`) === "Conflict", "A request ID cannot change its typed intent");
  const differentRequest = { ...request, requestId: "req-2", typedIntent: "different transition at counter 1" };
  assert(coordinator.resume(differentRequest, `sig:${digest(differentRequest)}`) === "CounterConflict", "Channel counter equality cannot lend idempotency to another request");
  const tenantB = { ...request, tenantId: "tenant-b" };
  assert(new Coordinator(empty(), new PeerReceiver()).resume(tenantB, `sig:${digest(tenantB)}`) === "Applied", "Same labels remain tenant-isolated");
  section("3. Boundary");
  console.log("POC blocker made executable: continuation and outbox checkpoints precede peer effects.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
