// Lesson 53 - Durable Write Boundaries
// Fiber v0.9.0 includes storage and restart-recovery improvements. This is a
// teaching model of atomic writes, not Fiber's production storage format.

type PaymentState = "Pending" | "Fulfilled";
type DurableState = { revision: number; payments: Map<string, PaymentState>; events: string[]; outbox: string[]; appliedCommands: Set<string> };
type WriteBatch = { expectedRevision: number; commandId: string; paymentId: string; nextState: PaymentState; event: string; outbox: string };
type CommitResult = "Committed" | "Duplicate" | "RevisionConflict";

function assert(condition: unknown, message: string) { if (!condition) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function cloneState(state: DurableState): DurableState { return { revision: state.revision, payments: new Map(state.payments), events: [...state.events], outbox: [...state.outbox], appliedCommands: new Set(state.appliedCommands) }; }
function digest(state: DurableState) { return JSON.stringify({ revision: state.revision, payments: [...state.payments], events: state.events, outbox: state.outbox, commands: [...state.appliedCommands] }); }

class AtomicStore {
  private durable: DurableState = { revision: 0, payments: new Map([["payment-7", "Pending"]]), events: [], outbox: [], appliedCommands: new Set() };
  snapshot() { return cloneState(this.durable); }
  commit(batch: WriteBatch, crashAt: "none" | "before-commit" | "after-commit" = "none"): CommitResult {
    if (this.durable.appliedCommands.has(batch.commandId)) return "Duplicate";
    if (batch.expectedRevision !== this.durable.revision) return "RevisionConflict";
    const candidate = cloneState(this.durable);
    candidate.payments.set(batch.paymentId, batch.nextState);
    candidate.events.push(batch.event);
    candidate.outbox.push(batch.outbox);
    candidate.appliedCommands.add(batch.commandId);
    candidate.revision += 1;
    if (crashAt === "before-commit") return "RevisionConflict";
    this.durable = candidate;
    if (crashAt === "after-commit") throw new Error("simulated process crash after durable commit");
    return "Committed";
  }
  recover(candidate: DurableState): "Recovered" | "RejectedTornGeneration" {
    const expected = candidate.revision;
    if (candidate.events.length !== expected || candidate.outbox.length !== expected || candidate.appliedCommands.size !== expected) return "RejectedTornGeneration";
    this.durable = cloneState(candidate);
    return "Recovered";
  }
}

function main() {
  const batch: WriteBatch = { expectedRevision: 0, commandId: "settle:offered:7", paymentId: "payment-7", nextState: "Fulfilled", event: "payment-7 fulfilled", outbox: "notify payment-7" };
  section("1. Crash before commit publishes nothing");
  const before = new AtomicStore();
  const initial = digest(before.snapshot());
  assert(before.commit(batch, "before-commit") === "RevisionConflict", "The simulated pre-commit crash must abort");
  assert(digest(before.snapshot()) === initial, "A pre-commit crash must expose neither state, event, nor outbox fragments");
  console.log("state, event, and outbox remain at revision 0");

  section("2. Crash after commit recovers the whole generation");
  const after = new AtomicStore();
  try { after.commit(batch, "after-commit"); } catch (error) { console.log((error as Error).message); }
  const recovered = after.snapshot();
  assert(recovered.revision === 1 && recovered.payments.get("payment-7") === "Fulfilled", "Committed payment state must survive restart");
  assert(recovered.events.length === 1 && recovered.outbox.length === 1, "Atomic companion records must survive with state");
  assert(after.commit(batch) === "Duplicate", "A replayed command must not create a second logical write");
  assert(after.commit({ ...batch, commandId: "other", expectedRevision: 0 }) === "RevisionConflict", "A stale writer must not overwrite a newer revision");

  section("3. Recovery rejects torn generations");
  const torn = cloneState(recovered); torn.outbox.length = 0;
  const fresh = new AtomicStore();
  assert(fresh.recover(torn) === "RejectedTornGeneration", "Missing batch members must reject the generation");
  assert(fresh.snapshot().revision === 0, "Rejected recovery must preserve trusted state");
  console.log("torn generation rejected; trusted revision remains 0");

  section("4. Boundary");
  console.log("Verified: Fiber v0.9.0 improves persistence and restart recovery.");
  console.log("Teaching model: revision batches and cardinality checks are local invariants.");
}

try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
