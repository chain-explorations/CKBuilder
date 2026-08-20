// Lesson 59 - Gossip Sync Recovery
// Fiber v0.9.0 improved stalled-peer rotation, disconnect cleanup, validation,
// and gossip cursor correctness. This models a conservative sync checkpoint.
type GossipMessage = { sequence: number; source: "remote" | "local"; signatureValid: boolean; chainReferenceValid: boolean; payload: string };
type NodeSync = { verifiedCursor: number };
type PeerSync = { peerId: string; pendingRetries: number; outbound: string[]; connected: boolean };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }

function ingestContiguous(sync: NodeSync, messages: GossipMessage[]) {
  const accepted: GossipMessage[] = [];
  for (const message of [...messages].sort((a, b) => a.sequence - b.sequence)) {
    if (message.source === "local") continue;
    if (message.sequence !== sync.verifiedCursor + 1) break;
    if (!message.signatureValid || !message.chainReferenceValid) break;
    accepted.push(message); sync.verifiedCursor = message.sequence;
  }
  return accepted;
}

function noteStall(peers: PeerSync[], activePeerId: string, retryLimit: number) {
  const active = peers.find((peer) => peer.peerId === activePeerId)!;
  active.pendingRetries += 1;
  if (active.pendingRetries <= retryLimit) return active.peerId;
  active.pendingRetries = 0;
  return peers.find((peer) => peer.connected && peer.peerId !== activePeerId)?.peerId ?? active.peerId;
}

function disconnect(peer: PeerSync) { peer.connected = false; peer.outbound.length = 0; peer.pendingRetries = 0; }

function main() {
  const sync: NodeSync = { verifiedCursor: 10 };
  const peerA: PeerSync = { peerId: "peer-a", pendingRetries: 0, outbound: ["range:11-20"], connected: true };
  const peerB: PeerSync = { peerId: "peer-b", pendingRetries: 0, outbound: [], connected: true };
  section("1. Advance only through verified contiguous remote gossip");
  const accepted = ingestContiguous(sync, [
    { sequence: 11, source: "remote", signatureValid: true, chainReferenceValid: true, payload: "channel-11" },
    { sequence: 12, source: "local", signatureValid: true, chainReferenceValid: true, payload: "our-message" },
    { sequence: 12, source: "remote", signatureValid: false, chainReferenceValid: true, payload: "forged" },
    { sequence: 13, source: "remote", signatureValid: true, chainReferenceValid: true, payload: "must-wait" },
  ]);
  assert(accepted.length === 1 && sync.verifiedCursor === 11, "Invalid sequence 12 must stop the checkpoint before sequence 13");
  assert(!accepted.some((item) => item.source === "local"), "Locally generated gossip must not advance a remote sync cursor");

  section("2. Retry is bounded, then the active sync peer rotates");
  assert(noteStall([peerA, peerB], "peer-a", 2) === "peer-a", "First stall remains within retry budget");
  assert(noteStall([peerA, peerB], "peer-a", 2) === "peer-a", "Second stall remains bounded");
  assert(noteStall([peerA, peerB], "peer-a", 2) === "peer-b", "Exhausted active peer must rotate to an available peer");
  const fromPeerB = ingestContiguous(sync, [{ sequence: 12, source: "remote", signatureValid: true, chainReferenceValid: true, payload: "channel-12" }]);
  assert(fromPeerB.length === 1 && sync.verifiedCursor === 12, "A rotated peer must continue from the node's durable verified cursor");

  section("3. Disconnect clears peer-scoped outbound state");
  disconnect(peerA);
  assert(!peerA.connected && peerA.outbound.length === 0 && peerA.pendingRetries === 0, "Stale outbound and retry state must not leak across reconnect");
  assert(sync.verifiedCursor === 12, "A disconnect must not erase the node-level durable cursor");
  console.log(`verified cursor ${sync.verifiedCursor}; active peer peer-b`);

  section("4. Boundary");
  console.log("Verified: Fiber v0.9.0 hardened gossip validation, rotation, cleanup, and cursor handling.");
  console.log("Teaching model: integer sequences and retry budget are simplified local fixtures.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
