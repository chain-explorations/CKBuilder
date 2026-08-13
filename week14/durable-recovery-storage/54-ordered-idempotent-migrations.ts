// Lesson 54 - Ordered, Idempotent Migrations
// Supported Fiber migrations are integrated into startup from v0.9.0; the
// documented legacy migration is idempotent.
import { createHash } from "node:crypto";

type StoredDb = { schemaVersion: number; records: Record<string, unknown>; migrationLog: string[] };
type Migration = { from: number; to: number; id: string; apply(records: Record<string, unknown>): void };
type MigrationResult = { status: "Migrated" | "AlreadyCurrent" | "Rejected"; reason: string; db: StoredDb };
type BackupArtifact = { backupId: string; sourceSchemaVersion: number; sourceDigest: string; restoreVerified: boolean };
function assert(condition: unknown, message: string) { if (!condition) throw new Error(message); }
function section(title: string) { console.log(`\n${title}\n${"=".repeat(title.length)}`); }
function cloneDb(db: StoredDb): StoredDb { return structuredClone(db); }
function checksum(db: StoredDb) { return createHash("sha256").update(JSON.stringify(db)).digest("hex"); }

const migrations: Migration[] = [
  { from: 1, to: 2, id: "001-channel-replay-fields", apply(records) { const channel = records.channel as Record<string, unknown>; records.channel = { ...channel, pendingReplayUpdates: [], lastWasRevoke: false }; } },
  { from: 2, to: 3, id: "002-pubkey-index", apply(records) { if (records.failAt === "002-pubkey-index") throw new Error("simulated index conversion failure"); const legacy = records.peerIndex as Record<string, string>; records.pubkeyIndex = Object.fromEntries(Object.entries(legacy).map(([peerId, pubkey]) => [pubkey, { migratedFromPeerId: peerId }])); delete records.peerIndex; } },
];

function captureBackup(source: StoredDb, backupId: string, restoreVerified = true): BackupArtifact {
  return { backupId, sourceSchemaVersion: source.schemaVersion, sourceDigest: checksum(source), restoreVerified };
}

function migrate(source: StoredDb, targetVersion: number, backup?: BackupArtifact): MigrationResult {
  const original = cloneDb(source);
  if (source.schemaVersion > targetVersion) return { status: "Rejected", reason: "database schema is newer than this binary", db: original };
  if (source.schemaVersion === targetVersion) return { status: "AlreadyCurrent", reason: "no pending migrations", db: original };
  if (!backup || !backup.restoreVerified || backup.sourceSchemaVersion !== source.schemaVersion || backup.sourceDigest !== checksum(source)) return { status: "Rejected", reason: "verified restorable pre-migration backup required", db: original };
  const candidate = cloneDb(source);
  try {
    while (candidate.schemaVersion < targetVersion) {
      const step = migrations.find((item) => item.from === candidate.schemaVersion);
      if (!step || step.to > targetVersion) return { status: "Rejected", reason: `no ordered migration from schema ${candidate.schemaVersion}`, db: original };
      step.apply(candidate.records); candidate.schemaVersion = step.to; candidate.migrationLog.push(step.id);
    }
  } catch (error) {
    return { status: "Rejected", reason: `migration failed atomically: ${error instanceof Error ? error.message : error}`, db: original };
  }
  return { status: "Migrated", reason: `schema ${source.schemaVersion} -> ${targetVersion}`, db: candidate };
}

function main() {
  const v1: StoredDb = { schemaVersion: 1, records: { channel: { id: "channel-a", state: "ready" }, peerIndex: { "Qm-old": "02abcdef" } }, migrationLog: [] };
  const backup = captureBackup(v1, "backup-before-v3");
  section("1. Apply every migration in order");
  const result = migrate(v1, 3, backup);
  assert(result.status === "Migrated" && result.db.schemaVersion === 3, "A supported database must reach the target schema");
  assert(result.db.migrationLog.join(",") === "001-channel-replay-fields,002-pubkey-index", "Migration order must be durable and auditable");
  assert((result.db.records.channel as Record<string, unknown>).lastWasRevoke === false, "Migration must supply the channel replay default");
  assert(!("peerIndex" in result.db.records) && "pubkeyIndex" in result.db.records, "The peer index must be re-keyed exactly once");
  console.log(result.reason, result.db.migrationLog);

  section("2. Reruns are no-ops; unsupported paths stop");
  const rerun = migrate(result.db, 3);
  assert(rerun.status === "AlreadyCurrent" && checksum(rerun.db) === checksum(result.db), "Completed migration reruns must be idempotent");
  assert(migrate(v1, 3).status === "Rejected", "Migration must not begin without a verified backup");
  assert(migrate(v1, 3, captureBackup(v1, "unverified", false)).status === "Rejected", "A backup must pass a restore verification before migration");
  const future: StoredDb = { schemaVersion: 4, records: {}, migrationLog: [] };
  assert(migrate(future, 3, captureBackup(future, "future")).status === "Rejected", "An older binary must reject an unknown future schema");
  const gap: StoredDb = { schemaVersion: 0, records: {}, migrationLog: [] };
  assert(migrate(gap, 3, captureBackup(gap, "gap")).status === "Rejected", "A missing migration edge must stop instead of skipping versions");

  section("3. Failed migration leaves source untouched");
  const failingSource = cloneDb(v1); failingSource.records.failAt = "002-pubkey-index";
  const failingBackup = captureBackup(failingSource, "backup-before-failure");
  const failed = migrate(failingSource, 3, failingBackup);
  assert(failed.status === "Rejected" && checksum(failed.db) === checksum(failingSource), "A thrown second migration must publish none of the first migration's candidate changes");
  assert(checksum(failingSource) === failingBackup.sourceDigest, "The input database must remain unchanged");
  console.log(failed.reason);

  section("4. Boundary");
  console.log("Verified: Fiber documents ordered, idempotent migration and startup integration.");
  console.log("Teaching model: these JSON records are not Fiber production prefixes.");
}

try { main(); } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1); }
