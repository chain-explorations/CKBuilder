// Lesson 76 - One auditable decision requires every independent evidence class.
type Evidence = { releaseTag: string; artifactDigest?: string; artifactFilename: string; artifactVersion: string; artifactOs: string; artifactArch: string; artifactPortable: boolean; targetOs: string; targetArch: string; targetPortable: boolean; artifactIdentityVerified: boolean; signatureVerified: boolean; chain: string; compatibilityVerified: boolean; checkpointVerified: boolean; canaryHealthy: boolean; healthAgeSeconds: number; rollbackDrill: boolean; sourceUrl?: string };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function decide(e: Evidence) {
  const normalizedTag=e.releaseTag.startsWith("v")?e.releaseTag:`v${e.releaseTag}`;
  const checks = {
    primarySource: e.sourceUrl === `https://github.com/nervosnetwork/ckb/releases/tag/${normalizedTag}`,
    taggedArtifact: /^v?0\.210\.0$/.test(e.releaseTag) && Boolean(e.artifactDigest?.match(/^[0-9a-f]{64}$/)),
    artifactIdentity: e.artifactIdentityVerified && e.artifactVersion === normalizedTag.slice(1) && e.artifactFilename.includes(`ckb_v${e.artifactVersion}_`) && e.artifactOs === e.targetOs && e.artifactArch === e.targetArch && e.artifactPortable === e.targetPortable,
    signature: e.signatureVerified,
    chainBinding: e.chain === "mainnet" && e.compatibilityVerified && e.checkpointVerified,
    freshCanary: e.canaryHealthy && e.healthAgeSeconds <= 60,
    rollback: e.rollbackDrill
  };
  const failed=Object.entries(checks).filter(([,ok])=>!ok).map(([name])=>name); return { decision: failed.length ? "Blocked" : "Approved", checks, failed };
}
const base: Evidence = { releaseTag:"v0.210.0",artifactDigest:"ab".repeat(32),artifactFilename:"ckb_v0.210.0_aarch64-apple-darwin.zip",artifactVersion:"0.210.0",artifactOs:"macos",artifactArch:"arm64",artifactPortable:false,targetOs:"macos",targetArch:"arm64",targetPortable:false,artifactIdentityVerified:true,signatureVerified:true,chain:"mainnet",compatibilityVerified:true,checkpointVerified:true,canaryHealthy:true,healthAgeSeconds:20,rollbackDrill:true,sourceUrl:"https://github.com/nervosnetwork/ckb/releases/tag/v0.210.0" };
assert(decide(base).decision === "Approved", "Complete independent evidence approves rollout");
assert(decide({ ...base, signatureVerified:false }).failed.includes("signature"), "Digest without signature blocks");
assert(decide({ ...base, checkpointVerified:false }).failed.includes("chainBinding"), "Artifact trust cannot replace chain evidence");
assert(decide({ ...base, healthAgeSeconds:600 }).failed.includes("freshCanary"), "Stale canary evidence blocks");
assert(decide({ ...base, rollbackDrill:false }).failed.includes("rollback"), "Untested rollback blocks");
assert(decide({ ...base, sourceUrl:undefined }).failed.includes("primarySource"), "Unattributed manifest cannot approve");
assert(decide({ ...base, sourceUrl:"https://github.com/nervosnetwork/ckb/releases/tag/v0.209.0" }).failed.includes("primarySource"), "Source URL must identify the asserted tag");
assert(decide({ ...base, artifactIdentityVerified:false }).failed.includes("artifactIdentity"), "Final manifest must preserve filename/platform/version identity verification");
console.log(JSON.stringify(decide(base),null,2));
