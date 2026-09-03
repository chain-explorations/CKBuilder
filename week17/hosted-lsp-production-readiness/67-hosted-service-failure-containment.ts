// Lesson 67 - Hosted service failure containment
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
type TenantState = { tenantId: string; channels: string[]; pending: number; version: number };
type Backup = { tenantId: string; payload: string; mac: string };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function hash(value: string) { return createHash("sha256").update(value).digest("hex"); }
class HostedService {
  readonly durable = new Map<string, TenantState>(); readonly active = new Set<string>(); readonly queue: string[] = []; readonly audit: string[] = [];
  publicForwarded = 0; private cursor = 0; private readonly backupKey: string; readonly maxActive: number; readonly globalPending: number; readonly perTenantPending: number;
  constructor(maxActive: number, globalPending: number, perTenantPending: number, backupKey: string) { this.maxActive = maxActive; this.globalPending = globalPending; this.perTenantPending = perTenantPending; this.backupKey = backupKey; }
  register(state: TenantState) { this.durable.set(state.tenantId, structuredClone(state)); }
  admit(tenantId: string) {
    const state = this.durable.get(tenantId); if (!state) return "UnknownTenant";
    const total = [...this.durable.values()].reduce((n,x) => n + x.pending, 0);
    if (state.pending >= this.perTenantPending || total >= this.globalPending) { this.audit.push(`contained-quota:${tenantId}`); return "QuotaRejected"; }
    state.pending++; return "Admitted";
  }
  requestHydration(tenantId: string) { if (this.durable.has(tenantId) && !this.queue.includes(tenantId)) this.queue.push(tenantId); }
  hydrateNext() {
    if (!this.queue.length) return undefined;
    const index = this.cursor % this.queue.length; const tenantId = this.queue.splice(index, 1)[0]; this.cursor++;
    if (this.active.size >= this.maxActive) { const evicted = [...this.active][0]; this.active.delete(evicted); this.audit.push(`evict-runtime-only:${evicted}`); }
    this.active.add(tenantId); return tenantId;
  }
  crashTenant(tenantId: string) { this.active.delete(tenantId); this.audit.push(`contained-crash:${tenantId}`); }
  forwardPublic() { this.publicForwarded++; return "Forwarded"; }
  private mac(tenantId: string, payload: string) { return createHmac("sha256", this.backupKey).update(`${tenantId}:${payload}`).digest("hex"); }
  private authentic(tenantId: string, payload: string, candidate: string) { const expected = Buffer.from(this.mac(tenantId, payload), "hex"); const received = Buffer.from(candidate, "hex"); return expected.length === received.length && timingSafeEqual(expected, received); }
  backup(tenantId: string): Backup { const payload = JSON.stringify(this.durable.get(tenantId)); return { tenantId, payload, mac: this.mac(tenantId, payload) }; }
  restore(targetTenantId: string, backup: Backup) {
    if (backup.tenantId !== targetTenantId || !this.authentic(backup.tenantId, backup.payload, backup.mac)) return false;
    try {
      const state = JSON.parse(backup.payload) as TenantState;
      if (state?.tenantId !== targetTenantId || !Array.isArray(state.channels) || !state.channels.every(x => typeof x === "string") || !Number.isSafeInteger(state.pending) || state.pending < 0 || !Number.isSafeInteger(state.version) || state.version < 1) return false;
      this.durable.set(targetTenantId, state); return true;
    } catch { this.audit.push(`contained-restore-parse:${targetTenantId}`); return false; }
  }
}
function main() {
  const service = new HostedService(2, 4, 2, "fixture-secret-kept-outside-the-backup");
  service.register({ tenantId: "a", channels: ["a-channel"], pending: 0, version: 1 });
  service.register({ tenantId: "b", channels: ["b-channel"], pending: 0, version: 1 });
  service.register({ tenantId: "abusive", channels: ["x"], pending: 2, version: 1 });
  section("1. One tenant cannot consume or disconnect the public plane");
  assert(service.admit("abusive") === "QuotaRejected", "Per-tenant quota must reject abusive admission early");
  assert(service.forwardPublic() === "Forwarded" && service.publicForwarded === 1, "Ordinary trampoline forwarding remains available");
  service.crashTenant("abusive"); assert(service.forwardPublic() === "Forwarded", "Tenant crash remains inside tenant runtime boundary");
  section("2. Hydration is bounded; eviction preserves durable state");
  for (const tenant of ["a", "b", "abusive"]) service.requestHydration(tenant);
  const hydrated = [service.hydrateNext(), service.hydrateNext(), service.hydrateNext()];
  assert(new Set(hydrated).size === 3, "Queued tenants each receive a hydration turn");
  assert(service.active.size === 2 && service.durable.size === 3, "Runtime cap evicts memory, never tenant state");
  assert(service.durable.get("a")?.channels[0] === "a-channel", "Evicted tenant channel remains durable");
  section("3. Backup and restore preserve tenant identity");
  const backupA = service.backup("a");
  assert(!service.restore("b", backupA), "Tenant A backup cannot overwrite tenant B");
  const forgedPayload = backupA.payload.replace("a-channel", "poison");
  assert(!service.restore("a", { ...backupA, payload: forgedPayload, mac: hash(`a:${forgedPayload}`) }), "Recomputed unkeyed checksum cannot forge an authenticated backup");
  assert(!service.restore("a", { ...backupA, payload: "{" }), "Malformed backup input remains contained without parsing into shared state");
  assert(service.restore("a", backupA), "Exact identity-bound backup restores");
  console.log(service.audit.join("\n"));
  section("4. Boundary");
  console.log("Teaching scheduler/quotas model a production requirement; hosted mode remains prototype direction.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
