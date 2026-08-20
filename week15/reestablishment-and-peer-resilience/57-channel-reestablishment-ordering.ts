// Lesson 57 - Channel Reestablishment Ordering
// Fiber v0.9.0 improved reestablishment, ChannelReady replay, and persisted
// commitment replay. This is a deterministic protocol-state teaching model.
type Phase = "Disconnected" | "AwaitingReestablish" | "Replaying" | "Ready";
type Reestablish = { epoch: number; channelId: string; commitmentNumber: number; revokeNonce: number };
type Result = "Accepted" | "Duplicate" | "RejectedStaleEpoch" | "RejectedOrder" | "RejectedStateMismatch";
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }

class ChannelSession {
  phase: Phase = "Disconnected";
  epoch = 0;
  private readyEpochs = new Set<number>();
  private replayed = new Set<string>();
  readonly sent: string[] = [];
  readonly channelId: string; readonly commitmentNumber: number; readonly revokeNonce: number; readonly pendingReplayUpdates: string[];
  constructor(channelId: string, commitmentNumber: number, revokeNonce: number, pendingReplayUpdates: string[]) { this.channelId = channelId; this.commitmentNumber = commitmentNumber; this.revokeNonce = revokeNonce; this.pendingReplayUpdates = pendingReplayUpdates; }
  connect() { this.epoch += 1; this.phase = "AwaitingReestablish"; return this.epoch; }
  disconnect() { this.phase = "Disconnected"; }
  receiveReestablish(message: Reestablish): Result {
    if (message.epoch !== this.epoch) return "RejectedStaleEpoch";
    if (this.phase !== "AwaitingReestablish") return "RejectedOrder";
    if (message.channelId !== this.channelId || message.commitmentNumber !== this.commitmentNumber || message.revokeNonce !== this.revokeNonce) return "RejectedStateMismatch";
    this.phase = "Replaying";
    for (const update of this.pendingReplayUpdates) { const key = `${this.epoch}:${update}`; if (!this.replayed.has(key)) { this.replayed.add(key); this.sent.push(`replay:${update}`); } }
    return "Accepted";
  }
  receiveChannelReady(epoch: number): Result {
    if (epoch !== this.epoch) return "RejectedStaleEpoch";
    if (this.readyEpochs.has(epoch)) return "Duplicate";
    if (this.phase !== "Replaying") return "RejectedOrder";
    this.readyEpochs.add(epoch); this.phase = "Ready"; this.sent.push("channel-ready"); return "Accepted";
  }
  addTlc(id: number): Result { if (this.phase !== "Ready") return "RejectedOrder"; this.sent.push(`add-tlc:${id}`); return "Accepted"; }
}

function main() {
  const channel = new ChannelSession("channel-a-b", 18, 9, ["commit-diff-18"]);
  section("1. Reestablish before replay before ready");
  const firstEpoch = channel.connect();
  assert(channel.addTlc(7) === "RejectedOrder", "New TLC traffic must wait for reestablishment");
  assert(channel.receiveChannelReady(firstEpoch) === "RejectedOrder", "ChannelReady must not precede state verification/replay");
  assert(channel.receiveReestablish({ epoch: firstEpoch, channelId: "channel-a-b", commitmentNumber: 18, revokeNonce: 9 }) === "Accepted", "Matching persisted state must enter replay");
  assert(channel.receiveChannelReady(firstEpoch) === "Accepted" && channel.phase === "Ready", "Ready follows completed replay");
  assert(channel.addTlc(7) === "Accepted", "New work starts only after ready");

  section("2. Duplicate and rapid reconnect traffic is harmless");
  assert(channel.receiveChannelReady(firstEpoch) === "Duplicate", "ChannelReady replay must be idempotent");
  channel.disconnect(); const secondEpoch = channel.connect();
  assert(channel.receiveReestablish({ epoch: firstEpoch, channelId: "channel-a-b", commitmentNumber: 18, revokeNonce: 9 }) === "RejectedStaleEpoch", "A delayed prior-connection handshake must not mutate the new session");
  assert(channel.receiveChannelReady(firstEpoch) === "RejectedStaleEpoch", "Old ready messages must not cross epochs");
  assert(channel.receiveReestablish({ epoch: secondEpoch, channelId: "channel-a-b", commitmentNumber: 17, revokeNonce: 9 }) === "RejectedStateMismatch", "A stale commitment view must not be accepted");
  assert(channel.receiveReestablish({ epoch: secondEpoch, channelId: "channel-a-b", commitmentNumber: 18, revokeNonce: 9 }) === "Accepted", "The exact persisted view reestablishes");
  assert(channel.receiveChannelReady(secondEpoch) === "Accepted", "The new epoch reaches ready once");
  assert(channel.sent.filter((item) => item === "replay:commit-diff-18").length === 2, "One replay is allowed per verified connection epoch");
  console.log(channel.sent.join(" -> "));

  section("3. Boundary");
  console.log("Verified: Fiber v0.9.0 improved reconnect ordering, ready replay, and commitment recovery.");
  console.log("Teaching model: epochs and message shapes here are not Fiber wire encodings.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
