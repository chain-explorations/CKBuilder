// Lesson 60 - Adversarial Peer Budgets
// Fiber v0.9.0 added resource-exhaustion and inbound-message protections.
// Repeated-invalid-message banning remains an experimental teaching policy.
type Message = { peerId: string; id: string; bytes: number; validEnvelope: boolean };
type Admission = "Accepted" | "Throttled" | "RejectedOversize" | "RejectedInvalid" | "RejectedBanned";
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }

class AdmissionController {
  private queues = new Map<string, Message[]>();
  private security = new Map<string, { strikes: number; bannedUntil: number; lastSeen: number }>();
  private cursor = 0;
  private clock = 0;
  readonly perPeerLimit: number; readonly globalLimit: number; readonly maxMessageBytes: number; readonly banThreshold: number; readonly perPeerBytes: number; readonly globalBytes: number; readonly maxSecurityPeers: number; readonly banTtl: number;
  constructor(perPeerLimit: number, globalLimit: number, maxMessageBytes: number, banThreshold: number, perPeerBytes: number, globalBytes: number, maxSecurityPeers: number, banTtl: number) { this.perPeerLimit = perPeerLimit; this.globalLimit = globalLimit; this.maxMessageBytes = maxMessageBytes; this.banThreshold = banThreshold; this.perPeerBytes = perPeerBytes; this.globalBytes = globalBytes; this.maxSecurityPeers = maxSecurityPeers; this.banTtl = banTtl; }
  private total() { return [...this.queues.values()].reduce((sum, queue) => sum + queue.length, 0); }
  private bytes(peerId?: string) { const queues = peerId ? [this.queues.get(peerId) ?? []] : [...this.queues.values()]; return queues.flat().reduce((sum, item) => sum + item.bytes, 0); }
  private state(peerId: string) {
    this.clock += 1;
    for (const [id, state] of this.security) if (state.bannedUntil > 0 && state.bannedUntil <= this.clock && this.queueSize(id) === 0) this.security.delete(id);
    let state = this.security.get(peerId);
    if (!state && this.security.size >= this.maxSecurityPeers) {
      const evictable = [...this.security.entries()].filter(([id, item]) => this.queueSize(id) === 0 && item.bannedUntil <= this.clock).sort((a, b) => a[1].lastSeen - b[1].lastSeen)[0];
      if (evictable) this.security.delete(evictable[0]); else return undefined;
    }
    state = this.security.get(peerId) ?? { strikes: 0, bannedUntil: 0, lastSeen: this.clock }; state.lastSeen = this.clock; this.security.set(peerId, state); return state;
  }
  admit(message: Message): Admission {
    const state = this.state(message.peerId); if (!state) return "Throttled";
    if (state.bannedUntil > this.clock) return "RejectedBanned";
    if (message.bytes > this.maxMessageBytes) return "RejectedOversize";
    if (!message.validEnvelope) {
      state.strikes += 1; if (state.strikes >= this.banThreshold) state.bannedUntil = this.clock + this.banTtl;
      return "RejectedInvalid";
    }
    const queue = this.queues.get(message.peerId) ?? [];
    if (queue.length >= this.perPeerLimit || this.total() >= this.globalLimit || this.bytes(message.peerId) + message.bytes > this.perPeerBytes || this.bytes() + message.bytes > this.globalBytes) return "Throttled";
    queue.push(message); this.queues.set(message.peerId, queue); return "Accepted";
  }
  drainFair(max: number) {
    const output: Message[] = []; const peers = [...this.queues.keys()].sort();
    while (output.length < max && peers.some((peer) => (this.queues.get(peer)?.length ?? 0) > 0)) {
      const peer = peers[this.cursor % peers.length]; this.cursor += 1;
      const item = this.queues.get(peer)?.shift(); if (item) output.push(item);
    }
    return output;
  }
  queueSize(peerId: string) { return this.queues.get(peerId)?.length ?? 0; }
  isBanned(peerId: string) { const state = this.security.get(peerId); return !!state && state.bannedUntil > this.clock; }
  securityStateSize() { return this.security.size; }
}

function main() {
  const gate = new AdmissionController(3, 5, 1024, 3, 320, 520, 8, 20);
  section("1. Per-peer and global queues remain bounded");
  for (let i = 0; i < 3; i++) assert(gate.admit({ peerId: "flood", id: `f${i}`, bytes: 100, validEnvelope: true }) === "Accepted", "Flood peer may use but not exceed its budget");
  assert(gate.admit({ peerId: "flood", id: "f3", bytes: 100, validEnvelope: true }) === "Throttled", "Fourth flood message must receive backpressure");
  assert(gate.admit({ peerId: "honest", id: "h0", bytes: 100, validEnvelope: true }) === "Accepted", "An honest peer keeps a fair admission opportunity");
  assert(gate.admit({ peerId: "other", id: "o0", bytes: 100, validEnvelope: true }) === "Accepted", "Global capacity admits up to its bound");
  assert(gate.admit({ peerId: "other", id: "o1", bytes: 100, validEnvelope: true }) === "Throttled", "Global queue cannot grow without bound");

  section("2. Fair draining prevents one peer from monopolizing work");
  const drained = gate.drainFair(3);
  assert(new Set(drained.map((item) => item.peerId)).size === 3, "One drain round must serve three queued peers");
  assert(gate.queueSize("flood") === 2, "Flood backlog remains bounded after fair work");

  section("3. Malformed and oversized messages consume no queue slots");
  assert(gate.admit({ peerId: "attacker", id: "huge", bytes: 2048, validEnvelope: true }) === "RejectedOversize", "Oversized messages must fail before allocation");
  for (let i = 0; i < 3; i++) assert(gate.admit({ peerId: "attacker", id: `bad${i}`, bytes: 20, validEnvelope: false }) === "RejectedInvalid", "Malformed envelopes must fail validation");
  assert(gate.isBanned("attacker") && gate.admit({ peerId: "attacker", id: "later", bytes: 20, validEnvelope: true }) === "RejectedBanned", "Experimental strike policy contains repeated invalid senders");
  assert(gate.queueSize("attacker") === 0, "Rejected traffic must never enter work queues");
  for (let i = 0; i < 30; i++) gate.admit({ peerId: `rotating-${i}`, id: `bad-${i}`, bytes: 20, validEnvelope: false });
  assert(gate.securityStateSize() <= 8, "Arbitrary peer identities must not grow strike/ban metadata without bound");

  const byteGate = new AdmissionController(10, 10, 1024, 3, 300, 500, 8, 20);
  assert(byteGate.admit({ peerId: "p1", id: "b1", bytes: 200, validEnvelope: true }) === "Accepted", "First byte reservation fits");
  assert(byteGate.admit({ peerId: "p1", id: "b2", bytes: 101, validEnvelope: true }) === "Throttled", "Cumulative per-peer bytes must be bounded independently of item count");
  assert(byteGate.admit({ peerId: "p2", id: "b3", bytes: 300, validEnvelope: true }) === "Accepted", "Global byte budget can be filled exactly");
  assert(byteGate.admit({ peerId: "p3", id: "b4", bytes: 1, validEnvelope: true }) === "Throttled", "Cumulative global bytes must be bounded");
  byteGate.drainFair(1);
  assert(byteGate.admit({ peerId: "p3", id: "b5", bytes: 1, validEnvelope: true }) === "Accepted", "Draining work must release its byte reservation");
  console.log(drained.map((item) => `${item.peerId}:${item.id}`).join(", "));

  section("4. Boundary");
  console.log("Verified: Fiber v0.9.0 bounds inbound work and hardens resource-exhaustion paths.");
  console.log("Experimental teaching policy: the exact strike threshold and ban lifecycle are not a stable Fiber contract.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
