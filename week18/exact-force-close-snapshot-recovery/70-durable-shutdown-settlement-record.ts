// Lesson 70 - Durable shutdown settlement records (Fiber PR #1649 teaching model).
type RecordEntry = { channelId: string; closingTxHash: string; direction: "local" | "remote"; commitmentNumber: number; snapshotDigest: string };
type Channel = { channelId: string; state: "Waiting" | "Complete"; closingTxHash: string; direction: "local" | "remote" };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
class Store {
  readonly records = new Map<string, RecordEntry>(); readonly channels = new Map<string, Channel>(); readonly writes: string[] = [];
  putRecord(record: RecordEntry) { this.records.set(record.channelId, structuredClone(record)); this.writes.push(`record:${record.channelId}:${record.commitmentNumber}`); }
  recover(channelId: string) { const channel = this.channels.get(channelId); const record = this.records.get(channelId); if (!channel || !record) return "Retry"; if (record.closingTxHash !== channel.closingTxHash || record.direction !== channel.direction) return "Retry"; return "Ready"; }
  complete(channelId: string, crashAfterState = false) { const channel = this.channels.get(channelId); if (!channel || this.recover(channelId) !== "Ready") return false; if (channel.state !== "Complete") { channel.state = "Complete"; this.writes.push(`channel-complete:${channelId}`); } if (crashAfterState) throw new Error("crash-after-channel-state"); this.records.delete(channelId); this.writes.push(`record-delete:${channelId}`); return true; }
}
const store = new Store(); store.channels.set("c1", { channelId: "c1", state: "Waiting", closingTxHash: "tx-a", direction: "remote" });
store.putRecord({ channelId: "c1", closingTxHash: "wrong", direction: "remote", commitmentNumber: 7, snapshotDigest: "d1" });
assert(store.recover("c1") === "Retry", "Mismatched transaction record must be ignored");
store.putRecord({ channelId: "c1", closingTxHash: "tx-a", direction: "remote", commitmentNumber: 8, snapshotDigest: "d2" });
assert(store.records.size === 1 && store.recover("c1") === "Ready", "Verified replacement overwrites one channel key");
try { store.complete("c1", true); } catch (error) { assert(String(error).includes("crash-after-channel-state"), "Expected injected crash"); }
assert(store.channels.get("c1")?.state === "Complete" && store.records.has("c1"), "Crash cannot delete recovery evidence before durable completion");
assert(store.complete("c1") && !store.records.has("c1"), "Restart may idempotently delete retained record after state is complete");
assert(store.writes.filter(x => x === "channel-complete:c1").length === 1, "Restart must not repeat the logical channel transition");
assert(store.writes.indexOf("channel-complete:c1") < store.writes.lastIndexOf("record-delete:c1"), "Completion state must precede record deletion");
console.log(store.writes.join("\n"));
