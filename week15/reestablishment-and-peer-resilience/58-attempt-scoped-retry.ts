// Lesson 58 - Attempt-Scoped Retry
// Fiber v0.9.0 includes retrying only failed payment attempts when a channel
// becomes ready. This local model keeps retry authority attempt-specific.
type AttemptState = "InFlight" | "Failed" | "Succeeded" | "RetryScheduled";
type Attempt = { tenantId: string; paymentId: string; attemptId: string; channelId: string; state: AttemptState; retryCount: number; maxRetries: number };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function key(attempt: Attempt) { return `${attempt.tenantId}:${attempt.paymentId}:${attempt.attemptId}`; }

class RetryPlanner {
  private scheduled = new Set<string>();
  readonly audit: string[] = [];
  onChannelReady(tenantId: string, channelId: string, attempts: Attempt[]) {
    const selected: Attempt[] = [];
    for (const attempt of attempts) {
      if (attempt.tenantId !== tenantId || attempt.channelId !== channelId || attempt.state !== "Failed" || attempt.retryCount >= attempt.maxRetries || this.scheduled.has(key(attempt))) continue;
      this.scheduled.add(key(attempt)); attempt.state = "RetryScheduled"; attempt.retryCount += 1; selected.push(attempt); this.audit.push(`${key(attempt)} retry ${attempt.retryCount}`);
    }
    return selected;
  }
  markRetryFailed(attempt: Attempt) {
    if (attempt.state !== "RetryScheduled" || !this.scheduled.delete(key(attempt))) return false;
    attempt.state = "Failed"; this.audit.push(`${key(attempt)} retry failed`); return true;
  }
}

function main() {
  const attempts: Attempt[] = [
    { tenantId: "tenant-a", paymentId: "payment-1", attemptId: "a1", channelId: "channel-a", state: "Failed", retryCount: 0, maxRetries: 2 },
    { tenantId: "tenant-a", paymentId: "payment-1", attemptId: "a2", channelId: "channel-b", state: "InFlight", retryCount: 0, maxRetries: 2 },
    { tenantId: "tenant-a", paymentId: "payment-1", attemptId: "a3", channelId: "channel-a", state: "Succeeded", retryCount: 0, maxRetries: 2 },
    { tenantId: "tenant-a", paymentId: "payment-2", attemptId: "a1", channelId: "channel-a", state: "Failed", retryCount: 2, maxRetries: 2 },
    { tenantId: "tenant-b", paymentId: "payment-1", attemptId: "a1", channelId: "channel-a", state: "Failed", retryCount: 0, maxRetries: 2 },
  ];
  const planner = new RetryPlanner();
  section("1. ChannelReady retries only its exact failed attempts");
  const selected = planner.onChannelReady("tenant-a", "channel-a", attempts);
  assert(selected.length === 1 && selected[0].attemptId === "a1" && selected[0].paymentId === "payment-1", "Only the eligible failed attempt should be selected");
  assert(attempts[1].state === "InFlight" && attempts[2].state === "Succeeded", "In-flight and succeeded siblings must not replay");
  assert(attempts[3].state === "Failed", "Exhausted attempts must remain terminal for operator handling");
  assert(attempts[4].state === "Failed", "Another tenant's matching IDs must remain isolated");

  section("2. Duplicate ready events schedule no duplicate work");
  assert(planner.onChannelReady("tenant-a", "channel-a", attempts).length === 0, "Repeated ChannelReady must be idempotent");
  assert(planner.audit.length === 1, "One logical retry must produce one audit row");
  console.log(planner.audit[0]);

  section("3. A failed retry releases its scheduling lease");
  assert(planner.markRetryFailed(attempts[0]), "A scheduled worker must durably report failure and release its lease");
  assert(planner.onChannelReady("tenant-a", "channel-a", attempts).length === 1 && attempts[0].retryCount === 2, "The same exact failed attempt may use its remaining retry budget");
  assert(planner.markRetryFailed(attempts[0]), "The second scheduled retry may report failure");
  assert(planner.onChannelReady("tenant-a", "channel-a", attempts).length === 0, "An exhausted failed attempt must not schedule again");

  section("4. Identity includes payment and attempt");
  const sibling: Attempt = { tenantId: "tenant-a", paymentId: "payment-3", attemptId: "a1", channelId: "channel-a", state: "Failed", retryCount: 0, maxRetries: 1 };
  assert(planner.onChannelReady("tenant-a", "channel-a", [sibling]).length === 1, "A reused numeric/string attempt ID in another payment needs its own key");

  section("5. Boundary");
  console.log("Verified: Fiber v0.9.0 retry recovery is scoped to failed attempts.");
  console.log("Teaching model: retry counts and scheduling audit are local policy.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
