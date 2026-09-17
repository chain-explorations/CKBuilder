// Lesson 75 - Stage node rollout and preserve a tested rollback path.
type Stage = "Canary" | "RPC" | "Validator" | "Complete" | "RolledBack";
type Health = { cohort: "Canary" | "RPC" | "Validator"; observationId: string; version: string; chain: string; syncLag: number; peers: number; rpcErrors: number; consensusTip: string; sampledAt: number };
type Rollback = { backupVerified: boolean; previousBinaryVerified: boolean; migrationReversible: boolean; restoreDrillPassed: boolean };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
class Rollout {
  stage: Stage = "Canary"; readonly audit: string[] = []; readonly usedObservations = new Set<string>(); readonly targetVersion: string; readonly chain: string; readonly maxAge: number;
  constructor(targetVersion: string, chain: string, maxAge: number) { this.targetVersion=targetVersion; this.chain=chain; this.maxAge=maxAge; }
  healthy(h: Health, now: number) { const age=now-h.sampledAt; return h.cohort === this.stage && !this.usedObservations.has(h.observationId) && h.version === this.targetVersion && h.chain === this.chain && h.syncLag <= 2 && h.peers >= 3 && h.rpcErrors === 0 && /^0x[0-9a-f]{64}$/.test(h.consensusTip) && age >= 0 && age <= this.maxAge; }
  advance(h: Health, now: number) { if (!this.healthy(h,now) || ["Complete","RolledBack"].includes(this.stage)) return false; const next: Record<string,Stage> = { Canary:"RPC", RPC:"Validator", Validator:"Complete" }; this.usedObservations.add(h.observationId); this.audit.push(`${this.stage}->${next[this.stage]}`); this.stage=next[this.stage]; return true; }
  rollback(plan: Rollback) { if (!plan.backupVerified || !plan.previousBinaryVerified || !plan.restoreDrillPassed || !plan.migrationReversible) return false; this.audit.push(`${this.stage}->RolledBack`); this.stage="RolledBack"; return true; }
}
const rollout = new Rollout("0.210.0","mainnet",60), now=1000;
const health: Health = { cohort:"Canary",observationId:"canary-1",version:"0.210.0",chain:"mainnet",syncLag:1,peers:8,rpcErrors:0,consensusTip:`0x${"ab".repeat(32)}`,sampledAt:980 };
assert(!rollout.advance({ ...health, chain:"testnet" },now), "Wrong-chain canary cannot advance");
assert(!rollout.advance({ ...health, sampledAt:900 },now), "Stale health cannot advance");
assert(!rollout.advance({ ...health, sampledAt:1001 },now), "Future-dated health cannot advance");
assert(rollout.advance(health,now) && rollout.stage === "RPC", "Healthy canary advances one stage");
assert(!rollout.advance(health,now), "One observation cannot authorize another cohort");
const rpcHealth: Health = { ...health, cohort:"RPC", observationId:"rpc-1", sampledAt:990 };
assert(!rollout.advance({ ...rpcHealth, rpcErrors:1 },now), "RPC errors stop expansion");
const validatorHealth: Health = { ...health, cohort:"Validator", observationId:"validator-1", sampledAt:995 };
assert(rollout.advance(rpcHealth,now) && rollout.advance(validatorHealth,now) && rollout.stage === "Complete", "Each cohort needs its own fresh observation");
const failed = new Rollout("0.210.0","mainnet",60); assert(!failed.rollback({ backupVerified:true,previousBinaryVerified:true,migrationReversible:false,restoreDrillPassed:true }), "Irreversible migration cannot claim binary-only rollback");
assert(failed.rollback({ backupVerified:true,previousBinaryVerified:true,migrationReversible:true,restoreDrillPassed:true }), "Verified restore plan permits rollback");
console.log(rollout.audit.join("\n"));
