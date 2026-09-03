// Lesson 66 - Fail-closed semantic wallet policy
import { createHash } from "node:crypto";
type TlcId = { direction: "offered" | "received"; number: number };
type Tlc = { id: TlcId; amount: number; paymentHash: string; expiry: number };
type State = { counter: number; root: string; local: number; remote: number; tlcs: Tlc[] };
type Transition = { tenantId: string; channelId: string; operation: "Add" | "Fulfill" | "Timeout" | "Unknown"; before: State; after: State; target?: Tlc; preimage?: string; fee: number; nonce: string; height: number };
type Policy = { tenantId: string; channelId: string; maxFee: number; minExpiryDelta: number; maxTlc: number };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function hash(value: string) { return createHash("sha256").update(value).digest("hex"); }
function identity(tlc: Tlc) { return `${tlc.id.direction}:${tlc.id.number}`; }
function validIdentity(tlc: Tlc) { return ["offered", "received"].includes(tlc.id?.direction) && Number.isSafeInteger(tlc.id?.number) && tlc.id.number >= 0; }
function same(a: Tlc, b: Tlc) { return identity(a) === identity(b) && a.amount === b.amount && a.paymentHash === b.paymentHash && a.expiry === b.expiry; }
function uniqueIdentities(tlcs: Tlc[]) { return tlcs.every(validIdentity) && new Set(tlcs.map(identity)).size === tlcs.length; }
class WalletPolicy {
  readonly usedNonces = new Set<string>(); readonly policy: Policy;
  constructor(policy: Policy) { this.policy = policy; }
  approve(t: Transition) {
    const reject = (reason: string) => ({ approved: false, reason });
    if (t.tenantId !== this.policy.tenantId || t.channelId !== this.policy.channelId) return reject("wrong signer scope");
    if (!["Add", "Fulfill", "Timeout"].includes(t.operation)) return reject("unknown transition");
    if (this.usedNonces.has(t.nonce)) return reject("nonce reuse");
    if (t.after.counter !== t.before.counter + 1 || t.after.root !== hash(`${t.before.root}:${t.after.counter}`)) return reject("state lineage mismatch");
    if (!uniqueIdentities(t.before.tlcs) || !uniqueIdentities(t.after.tlcs)) return reject("malformed or duplicate TLC identity");
    const value = (state: State) => state.local + state.remote + state.tlcs.reduce((sum, tlc) => sum + tlc.amount, 0);
    if (t.fee < 0 || t.fee > this.policy.maxFee || value(t.before) !== value(t.after) + t.fee) return reject("balance or fee mismatch");
    const removed = t.before.tlcs.filter(x => !t.after.tlcs.some(y => same(x,y))); const added = t.after.tlcs.filter(x => !t.before.tlcs.some(y => same(x,y)));
    if (t.operation === "Add") {
      if (removed.length || added.length !== 1 || !t.target || !same(added[0], t.target)) return reject("undeclared TLC mutation");
      if (!/^[0-9a-f]{64}$/.test(t.target.paymentHash) || t.target.amount <= 0 || t.target.amount > this.policy.maxTlc || t.target.expiry < t.height + this.policy.minExpiryDelta) return reject("unsafe TLC terms");
    } else {
      if (added.length || removed.length !== 1 || !t.target || !same(removed[0], t.target)) return reject("wrong TLC removal");
      if (t.operation === "Fulfill" && (!t.preimage || hash(t.preimage) !== t.target.paymentHash)) return reject("preimage mismatch");
      if (t.operation === "Timeout" && t.height < t.target.expiry) return reject("premature timeout");
    }
    const direction = t.target?.id.direction;
    if (direction !== "offered" && direction !== "received") return reject("unknown TLC direction");
    const expected = { local: t.before.local - t.fee, remote: t.before.remote };
    if (t.operation === "Add") direction === "offered" ? expected.local -= t.target!.amount : expected.remote -= t.target!.amount;
    if (t.operation === "Fulfill") direction === "offered" ? expected.remote += t.target!.amount : expected.local += t.target!.amount;
    if (t.operation === "Timeout") direction === "offered" ? expected.local += t.target!.amount : expected.remote += t.target!.amount;
    if (t.after.local !== expected.local || t.after.remote !== expected.remote) return reject("TLC direction and balance outcome disagree");
    this.usedNonces.add(t.nonce); return { approved: true, reason: "semantic policy satisfied", signature: `wallet-signature:${hash(JSON.stringify(t))}` };
  }
}
function main() {
  const policy = new WalletPolicy({ tenantId: "tenant-a", channelId: "channel-1", maxFee: 2, minExpiryDelta: 20, maxTlc: 500 });
  const before: State = { counter: 4, root: "root-4", local: 600, remote: 400, tlcs: [] };
  const tlc: Tlc = { id: { direction: "offered", number: 7 }, amount: 100, paymentHash: hash("secret"), expiry: 150 };
  const after: State = { counter: 5, root: hash("root-4:5"), local: 499, remote: 400, tlcs: [tlc] };
  const valid: Transition = { tenantId: "tenant-a", channelId: "channel-1", operation: "Add", before, after, target: tlc, fee: 1, nonce: "nonce-1", height: 100 };
  section("1. Approve meaning, not an opaque digest");
  assert(policy.approve(valid).approved, "Exact declared TLC and conserved balances should pass");
  assert(!policy.approve({ ...valid, nonce: "nonce-2", after: { ...after, local: 498 } }).approved, "Hidden balance loss must fail");
  assert(!policy.approve({ ...valid, tenantId: "tenant-b", nonce: "nonce-3" }).approved, "Cross-tenant request must fail");
  assert(!policy.approve({ ...valid, operation: "Unknown", nonce: "nonce-4" }).approved, "Unknown intent must fail even when structurally complete");
  assert(!policy.approve({ ...valid, nonce: "nonce-1" }).approved, "Nonce slots cannot be reused");
  const duplicateIdentity = { ...tlc, amount: 90 };
  assert(!policy.approve({ ...valid, nonce: "nonce-duplicate", after: { ...after, tlcs: [tlc, duplicateIdentity] } }).approved, "Same direction-aware TLC identity cannot appear with different terms");
  const malformedIdentity = { ...tlc, id: { direction: "offered", number: -1 } } as Tlc;
  assert(!policy.approve({ ...valid, nonce: "nonce-malformed", target: malformedIdentity, after: { ...after, tlcs: [malformedIdentity] } }).approved, "Malformed numeric TLC identity fails closed");
  section("2. Removal requires exact outcome evidence");
  const removalBase = { tenantId: "tenant-a", channelId: "channel-1", before: after, after: { counter: 6, root: hash(`${after.root}:6`), local: 499, remote: 500, tlcs: [] }, target: tlc, fee: 0, height: 120 };
  assert(!policy.approve({ ...removalBase, operation: "Fulfill", preimage: "wrong", nonce: "nonce-5" }).approved, "Wrong preimage cannot authorize removal");
  assert(!policy.approve({ ...removalBase, operation: "Timeout", nonce: "nonce-6" }).approved, "Unexpired TLC cannot time out");
  assert(!policy.approve({ ...removalBase, operation: "Fulfill", preimage: "secret", nonce: "nonce-redirect", after: { ...removalBase.after, local: 599, remote: 400 } }).approved, "Offered fulfillment cannot redirect the reserved value back to local balance");
  assert(policy.approve({ ...removalBase, operation: "Fulfill", preimage: "secret", nonce: "nonce-7" }).approved, "Exact full preimage can authorize fulfillment");
  section("3. Boundary");
  console.log("Teaching policy: Fiber's open design calls complete production signer policy unfinished.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
