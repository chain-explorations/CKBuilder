// Lesson 72 - Audit actual-snapshot settlement for live and offline recovery.
type Tlc = { direction: "offered" | "received"; number: number; phase: "Committed" | "LocalAnnounced" | "AnnounceWaitPrevAck" };
type Audit = { actor: "live" | "offline"; snapshotVerified: boolean; published: Tlc[]; local: Tlc[]; terminalUnlocks: number[] };
function key(tlc: Tlc) { return `${tlc.direction}:${tlc.number}`; }
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function reconcile(input: Audit, exactOutcomeProofs = new Set<string>()) {
  if (!input.snapshotVerified) return { status: "Waiting", blockers: ["verified historical snapshot"] };
  const localKeys = new Set(input.local.map(key)); const unresolved = input.published.filter(tlc => !exactOutcomeProofs.has(key(tlc))); const blockers = unresolved.filter(tlc => localKeys.has(key(tlc))).map(key);
  const missingLocal = unresolved.filter(tlc => !localKeys.has(key(tlc))).map(tlc => `missing-local:${key(tlc)}`);
  return { status: blockers.length || missingLocal.length ? "Waiting" : "Complete", blockers: [...blockers, ...missingLocal], ignoredLocal: input.local.filter(tlc => !input.published.some(x => key(x) === key(tlc))).map(key), balanceUnlocks: input.terminalUnlocks.filter(x => x === 0xfe || x === 0xff) };
}
const preceding: Audit = { actor: "live", snapshotVerified: true, published: [{ direction: "received", number: 3, phase: "Committed" }], local: [{ direction: "received", number: 3, phase: "Committed" }, { direction: "offered", number: 9, phase: "LocalAnnounced" }], terminalUnlocks: [0xfe] };
const first = reconcile(preceding);
assert(first.status === "Waiting" && first.blockers.includes("received:3"), "Included TLC remains a blocker");
assert(first.ignoredLocal?.includes("offered:9"), "LocalAnnounced TLC absent from preceding commitment cannot block");
assert(first.balanceUnlocks?.length === 1, "Party-balance unlock is audited separately from TLC identity");
const resolved = reconcile({ ...preceding, actor: "offline", local: [{ direction: "offered", number: 9, phase: "LocalAnnounced" }] });
assert(resolved.status === "Waiting" && resolved.blockers.includes("missing-local:received:3"), "Published TLC missing from local state remains unknown/waiting");
assert(reconcile({ ...preceding, snapshotVerified: false }).status === "Waiting", "Live or offline recovery cannot finalize without verified snapshot");
assert(reconcile(preceding, new Set(["received:3"])).status === "Complete", "Exact retained outcome proof resolves an immutable published TLC");
assert(reconcile({ ...preceding, actor: "offline", published: [], local: preceding.local }).status === "Complete", "Absent pending-only TLCs do not strand preceding-commitment settlement");
console.log(JSON.stringify({ preceding: first, missingLocal: resolved }, null, 2));
