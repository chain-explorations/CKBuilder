// Lesson 61 - Tenant-Isolated Data Plane
// Hosted multi-tenant LSP support is a post-v0.9.0 design/branch direction,
// not a released Fiber protocol feature. This exercise models its boundaries.
import { createHmac, timingSafeEqual } from "node:crypto";
type Role = "tenant" | "operator";
type Method = "new_invoice" | "get_payment" | "open_channel" | "list_tenants";
type TokenPayload = { role: Role; tenantId?: string; methods: Method[] };
type Token = { payload: TokenPayload; signature: string };
type RpcResult = { status: "Allowed" | "Denied"; context?: string; reason: string };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function canonical(payload: TokenPayload) { return JSON.stringify({ role: payload.role, tenantId: payload.tenantId ?? null, methods: [...payload.methods].sort() }); }
function sameHex(a: string, b: string) { if (!/^[0-9a-f]{64}$/i.test(a) || !/^[0-9a-f]{64}$/i.test(b)) return false; return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex")); }

class HostedService {
  private readonly secret = "week16-token-authority";
  private readonly publicTrampolineId = "public-T";
  private readonly store = new Map<string, unknown>();
  private readonly channelOwner = new Map<string, string>();
  issue(payload: TokenPayload): Token { return { payload: structuredClone(payload), signature: createHmac("sha256", this.secret).update(canonical(payload)).digest("hex") }; }
  private verify(token: Token) { return sameHex(token.signature, createHmac("sha256", this.secret).update(canonical(token.payload)).digest("hex")); }
  authorize(token: Token, method: Method): RpcResult {
    if (!this.verify(token)) return { status: "Denied", reason: "invalid token signature" };
    if (!token.payload.methods.includes(method)) return { status: "Denied", reason: "method outside token allowlist" };
    if (token.payload.role === "tenant" && !token.payload.tenantId) return { status: "Denied", reason: "tenant scope missing" };
    return { status: "Allowed", context: token.payload.role === "tenant" ? token.payload.tenantId : "operator", reason: "authenticated scope" };
  }
  putTenant(token: Token, method: Method, key: string, value: unknown) { const auth = this.authorize(token, method); if (auth.status === "Denied" || auth.context === "operator") return false; this.store.set(`tenant:${auth.context}:${key}`, value); return true; }
  getTenant(token: Token, method: Method, key: string) { const auth = this.authorize(token, method); if (auth.status === "Denied" || auth.context === "operator") return undefined; return this.store.get(`tenant:${auth.context}:${key}`); }
  bindPrivateChannel(token: Token, channelId: string, peerId: string) { const auth = this.authorize(token, "open_channel"); if (auth.status === "Denied" || auth.context === "operator" || peerId !== this.publicTrampolineId) return false; const owner = this.channelOwner.get(channelId); if (owner && owner !== auth.context) return false; this.channelOwner.set(channelId, auth.context!); return true; }
  dispatchChannel(token: Token, channelId: string) { const auth = this.authorize(token, "get_payment"); return auth.status === "Allowed" && auth.context === this.channelOwner.get(channelId); }
}

function main() {
  const service = new HostedService();
  const tenantA = service.issue({ role: "tenant", tenantId: "tenant-a", methods: ["new_invoice", "get_payment", "open_channel"] });
  const tenantB = service.issue({ role: "tenant", tenantId: "tenant-b", methods: ["new_invoice", "get_payment", "open_channel"] });
  const operator = service.issue({ role: "operator", methods: ["list_tenants"] });
  section("1. Authentication selects an allowlisted tenant context");
  assert(service.putTenant(tenantA, "new_invoice", "invoice:7", { amount: 100 }), "Tenant A may write through its allowed method");
  assert(service.getTenant(tenantA, "get_payment", "invoice:7") !== undefined, "Tenant A may read its namespace");
  assert(service.getTenant(tenantB, "get_payment", "invoice:7") === undefined, "Tenant B cannot observe Tenant A's identical local key");
  assert(service.authorize(operator, "new_invoice").status === "Denied", "Operator authority must not silently become tenant payment authority");
  const forged: Token = { payload: { ...tenantA.payload, tenantId: "tenant-b" }, signature: tenantA.signature };
  assert(service.authorize(forged, "get_payment").status === "Denied", "Changing tenant claims must invalidate the credential");

  section("2. Channel ownership is separate from a caller-supplied ID");
  assert(service.bindPrivateChannel(tenantA, "private-channel-a", "public-T"), "An authenticated tenant may bind one real private channel to Public T");
  assert(!service.bindPrivateChannel(tenantA, "public-peer-channel", "random-peer"), "Hosted open_channel must not create arbitrary public peer links");
  assert(!service.bindPrivateChannel(tenantB, "private-channel-a", "public-T"), "A second tenant must not overwrite existing channel ownership");
  assert(!service.bindPrivateChannel(operator, "operator-channel", "public-T"), "Operator token must not bind a tenant private channel");
  assert(service.dispatchChannel(tenantA, "private-channel-a"), "Owning tenant can dispatch its channel");
  assert(!service.dispatchChannel(tenantB, "private-channel-a"), "A valid token for another tenant cannot dispatch the channel");
  console.log("one public network plane; two isolated tenant data planes");

  section("3. Boundary");
  console.log("Design direction: issue #1625 proposes tenant namespaces, scoped tokens, and one public trampoline.");
  console.log("Teaching model: HMAC tokens and Map keyspaces are not Fiber's Biscuit/store implementation.");
}
try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
