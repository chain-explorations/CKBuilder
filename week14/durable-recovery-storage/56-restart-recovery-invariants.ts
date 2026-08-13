// Lesson 56 - Restart Recovery Invariants
// Fiber v0.9.0 reports improved channel/CCH/payment restart recovery. This
// deterministic planner models conservative resumption, not its actor runtime.
type Status = "Pending" | "InFlight" | "Succeeded" | "Failed";
type OperationKind = "fiber-payment" | "lnd-payment" | "receive-btc" | "cch-send";
type SettlementIdentity = { channelId: string; tlcKey: string; paymentHash: string; proofId: string };
type Operation = { tenantId: string; operationId: string; kind: OperationKind; status: Status; attemptIds: string[]; trackerKey?: string; settlement?: SettlementIdentity };
type ChainEvidence = SettlementIdentity & { tenantId: string; operationId: string; transactionId: string; authenticated: boolean; committed: boolean };
type RecoveryAction = { key: string; operationId: string; action: "resume-failed-attempt" | "resume-lnd-tracker" | "resume-receive-creation" | "resume-cch-send" | "reconcile-on-chain" };
type DurableRecoveryState = { applied: Set<string>; transitions: string[] };
function assert(condition: unknown, message: string) { if (!condition) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }

class RecoveryCoordinator {
  private readonly durable: DurableRecoveryState;
  constructor(durable: DurableRecoveryState) { this.durable = durable; }
  get transitions() { return this.durable.transitions; }
  plan(operations: Operation[], evidence: ChainEvidence[]): RecoveryAction[] {
    const actions: RecoveryAction[] = [];
    const trackerOwners = new Set<string>();
    for (const operation of operations) {
      if (operation.status === "Succeeded") continue;
      const settlement = operation.settlement;
      const proof = settlement ? evidence.find((item) => item.tenantId === operation.tenantId && item.operationId === operation.operationId && item.channelId === settlement.channelId && item.tlcKey === settlement.tlcKey && item.paymentHash === settlement.paymentHash && item.proofId === settlement.proofId) : undefined;
      if (proof) {
        if (proof.authenticated && proof.committed) actions.push({ key: `${operation.tenantId}:${operation.operationId}:${proof.transactionId}`, operationId: operation.operationId, action: "reconcile-on-chain" });
        continue;
      }
      if (operation.kind === "fiber-payment") {
        if (operation.status === "Failed") actions.push({ key: `${operation.tenantId}:${operation.operationId}:failed`, operationId: operation.operationId, action: "resume-failed-attempt" });
      } else if (operation.kind === "lnd-payment" && operation.trackerKey) {
        const scopedTracker = `${operation.tenantId}:${operation.trackerKey}`;
        if (!trackerOwners.has(scopedTracker)) { trackerOwners.add(scopedTracker); actions.push({ key: scopedTracker, operationId: operation.operationId, action: "resume-lnd-tracker" }); }
      } else if (operation.kind === "receive-btc" && operation.status === "Pending") {
        actions.push({ key: `${operation.tenantId}:${operation.operationId}:create`, operationId: operation.operationId, action: "resume-receive-creation" });
      } else if (operation.kind === "cch-send" && operation.status === "InFlight") {
        actions.push({ key: `${operation.tenantId}:${operation.operationId}:cch-send`, operationId: operation.operationId, action: "resume-cch-send" });
      }
    }
    return actions;
  }
  apply(actions: RecoveryAction[]) {
    for (const action of actions) { if (this.durable.applied.has(action.key)) continue; this.durable.applied.add(action.key); this.durable.transitions.push(`${action.key} -> ${action.action}`); }
  }
}

function main() {
  const operations: Operation[] = [
    { tenantId: "tenant-a", operationId: "fiber-ok", kind: "fiber-payment", status: "Succeeded", attemptIds: ["a1"] },
    { tenantId: "tenant-a", operationId: "fiber-failed", kind: "fiber-payment", status: "Failed", attemptIds: ["a1", "a2"] },
    { tenantId: "tenant-a", operationId: "lnd-1", kind: "lnd-payment", status: "InFlight", attemptIds: [], trackerKey: "invoice-77" },
    { tenantId: "tenant-a", operationId: "lnd-duplicate", kind: "lnd-payment", status: "InFlight", attemptIds: [], trackerKey: "invoice-77" },
    { tenantId: "tenant-b", operationId: "lnd-other-tenant", kind: "lnd-payment", status: "InFlight", attemptIds: [], trackerKey: "invoice-77" },
    { tenantId: "tenant-a", operationId: "receive-1", kind: "receive-btc", status: "Pending", attemptIds: [] },
    { tenantId: "tenant-a", operationId: "cch-send-1", kind: "cch-send", status: "InFlight", attemptIds: ["fiber-attempt-1"] },
    { tenantId: "tenant-a", operationId: "chain-settled", kind: "fiber-payment", status: "InFlight", attemptIds: ["a1"], settlement: { channelId: "channel-a", tlcKey: "offered:7", paymentHash: "11".repeat(32), proofId: "proof-7" } },
  ];
  const chainSettled = operations.find((item) => item.operationId === "chain-settled")!;
  const evidence: ChainEvidence[] = [{ tenantId: "tenant-a", operationId: "chain-settled", ...chainSettled.settlement!, transactionId: "0xsettlement", authenticated: true, committed: true }];
  const durable: DurableRecoveryState = { applied: new Set(), transitions: [] };
  const coordinator = new RecoveryCoordinator(durable);
  section("1. Rebuild work from durable intent, not process memory");
  const plan = coordinator.plan(operations, evidence);
  assert(!plan.some((item) => item.operationId === "fiber-ok"), "Succeeded work must never restart");
  assert(plan.some((item) => item.operationId === "fiber-failed" && item.action === "resume-failed-attempt"), "Only incomplete failed Fiber work is retryable");
  assert(plan.filter((item) => item.action === "resume-lnd-tracker").length === 2, "Duplicate trackers coalesce within a tenant but remain tenant-isolated");
  assert(plan.some((item) => item.operationId === "receive-1" && item.action === "resume-receive-creation"), "Persisted receive creation must resume");
  assert(plan.some((item) => item.operationId === "cch-send-1" && item.action === "resume-cch-send"), "A durable in-flight CCH send phase must resume after restart");

  section("2. Exact committed CKB evidence wins over blind retry");
  assert(plan.find((item) => item.operationId === "chain-settled")?.action === "reconcile-on-chain", "Exact committed TLC proof must reconcile instead of resend");
  const weakOperation = { ...chainSettled, operationId: "weak-proof" };
  const weak = coordinator.plan([weakOperation], [{ tenantId: "tenant-a", operationId: "weak-proof", ...weakOperation.settlement!, transactionId: "0xunconfirmed", authenticated: true, committed: false }]);
  assert(weak.length === 0, "Unconfirmed evidence must not invent a recovery transition");
  const tenantCollision = coordinator.plan([{ ...chainSettled, tenantId: "tenant-b" }], evidence);
  assert(!tenantCollision.some((item) => item.action === "reconcile-on-chain"), "Another tenant's same operation ID and TLC tuple must not authorize reconciliation");

  section("3. Applying the same restart plan is idempotent");
  coordinator.apply(plan); const once = coordinator.transitions.length;
  const restartedCoordinator = new RecoveryCoordinator(durable); restartedCoordinator.apply(plan);
  assert(restartedCoordinator.transitions.length === once, "A new coordinator must load durable idempotency keys and avoid duplicate transitions");
  console.log(coordinator.transitions.join("\n"));

  section("4. Recovery audit");
  console.log(`planned actions: ${plan.length}`);
  console.log(`logical transitions: ${coordinator.transitions.length}`);
  console.log("unknown/unconfirmed chain evidence: retained without mutation");

  section("5. Boundary");
  console.log("Verified: Fiber v0.9.0 improves CCH, LND, receive-side, channel, and payment restart safety.");
  console.log("Teaching model: action keys and recovery selection are local simplifications.");
}

try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
