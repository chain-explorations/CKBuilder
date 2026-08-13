// Lesson 55 - Backup And Restore Integrity
// Fiber v0.9.0 added backup/restore support and restrictive backup file
// permissions. This in-memory manifest teaches validation boundaries.
import { createHash } from "node:crypto";

type Network = "mainnet" | "testnet";
type StoreImage = { nodeId: string; network: Network; schemaVersion: number; revision: number; keyFingerprint: string; records: Record<string, unknown> };
type Manifest = { formatVersion: 1; nodeId: string; network: Network; schemaVersion: number; revision: number; keyFingerprint: string; entryCount: number; payloadDigest: string; fileMode: number };
type Backup = { manifest: Manifest; payload: string };
type RestorePolicy = { expectedNodeId: string; expectedNetwork: Network; expectedKeyFingerprint: string; maxSchemaVersion: number; destinationEmpty: boolean };
function assert(condition: unknown, message: string) { if (!condition) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function sha256(value: string) { return createHash("sha256").update(value).digest("hex"); }
function countEntries(image: StoreImage) { return Object.keys(image.records).length; }

function createBackup(image: StoreImage): Backup {
  const payload = JSON.stringify(structuredClone(image));
  return { payload, manifest: { formatVersion: 1, nodeId: image.nodeId, network: image.network, schemaVersion: image.schemaVersion, revision: image.revision, keyFingerprint: image.keyFingerprint, entryCount: countEntries(image), payloadDigest: sha256(payload), fileMode: 0o600 } };
}

function restore(backup: Backup, policy: RestorePolicy): { status: "Restored" | "Rejected"; reason: string; image?: StoreImage } {
  const { manifest, payload } = backup;
  if (manifest.formatVersion !== 1 || manifest.fileMode !== 0o600) return { status: "Rejected", reason: "unsupported format or unsafe backup permissions" };
  if (sha256(payload) !== manifest.payloadDigest) return { status: "Rejected", reason: "payload checksum mismatch" };
  let image: StoreImage;
  try { image = JSON.parse(payload) as StoreImage; } catch { return { status: "Rejected", reason: "payload is not valid JSON" }; }
  if (image.nodeId !== manifest.nodeId || image.network !== manifest.network || image.schemaVersion !== manifest.schemaVersion || image.revision !== manifest.revision || image.keyFingerprint !== manifest.keyFingerprint || countEntries(image) !== manifest.entryCount) return { status: "Rejected", reason: "manifest does not describe payload" };
  if (manifest.nodeId !== policy.expectedNodeId || manifest.network !== policy.expectedNetwork || manifest.keyFingerprint !== policy.expectedKeyFingerprint) return { status: "Rejected", reason: "node identity, network, or key mismatch" };
  if (manifest.schemaVersion > policy.maxSchemaVersion) return { status: "Rejected", reason: "backup schema is newer than binary" };
  if (!policy.destinationEmpty) return { status: "Rejected", reason: "restore requires an empty staging destination" };
  return { status: "Restored", reason: `validated revision ${manifest.revision}`, image };
}

function main() {
  const source: StoreImage = { nodeId: "02node-a", network: "mainnet", schemaVersion: 3, revision: 88, keyFingerprint: "key-fp-a", records: { channel: { id: "a-b", state: "ready" }, payment: { id: "p7", state: "pending" } } };
  const backup = createBackup(source);
  const policy: RestorePolicy = { expectedNodeId: source.nodeId, expectedNetwork: "mainnet", expectedKeyFingerprint: source.keyFingerprint, maxSchemaVersion: 3, destinationEmpty: true };

  section("1. A complete identity-bound snapshot restores");
  const accepted = restore(backup, policy);
  assert(accepted.status === "Restored" && accepted.image?.revision === 88, "A verified snapshot must restore its exact revision");
  assert(backup.manifest.fileMode === 0o600, "Backup metadata must require owner-only access");
  console.log(accepted.reason, backup.manifest.payloadDigest.slice(0, 16));

  section("2. Corruption and manifest lies are rejected");
  assert(restore({ ...backup, payload: `${backup.payload} ` }, policy).status === "Rejected", "One changed byte must invalidate the digest");
  const forgedCount = { ...backup, manifest: { ...backup.manifest, entryCount: 99 } };
  assert(restore(forgedCount, policy).status === "Rejected", "A forged manifest count must not restore");
  const malformedPayload = "{";
  const malformed = { ...backup, payload: malformedPayload, manifest: { ...backup.manifest, payloadDigest: sha256(malformedPayload) } };
  assert(restore(malformed, policy).status === "Rejected", "Malformed payload must not restore even with a matching digest");

  section("3. Restore is scoped, staged, and version-aware");
  assert(restore(backup, { ...policy, expectedNetwork: "testnet" }).status === "Rejected", "Mainnet state must not enter a testnet node");
  assert(restore(backup, { ...policy, expectedNodeId: "02node-b" }).status === "Rejected", "Another node identity must not inherit channel state");
  assert(restore(backup, { ...policy, expectedKeyFingerprint: "key-fp-b" }).status === "Rejected", "Wrong key material must stop restore");
  assert(restore(backup, { ...policy, maxSchemaVersion: 2 }).status === "Rejected", "An older binary must reject a future backup schema");
  assert(restore(backup, { ...policy, destinationEmpty: false }).status === "Rejected", "Restore must not merge blindly into live state");
  const unsafe = { ...backup, manifest: { ...backup.manifest, fileMode: 0o644 } };
  assert(restore(unsafe, policy).status === "Rejected", "World-readable backup permissions must fail policy");
  console.log("corrupt, cross-network, cross-node, future, live-destination, and unsafe-mode restores rejected");

  section("4. Boundary");
  console.log("Verified: Fiber v0.9.0 added backend backup/restore and restrictive permissions.");
  console.log("Teaching model: the manifest and key fingerprint are operator safeguards.");
}

try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
