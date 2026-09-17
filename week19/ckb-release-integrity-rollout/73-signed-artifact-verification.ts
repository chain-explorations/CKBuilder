// Lesson 73 - Signed artifact verification for CKB v0.210.0.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
type Artifact = { filename: string; bytes: string; version: string; os: string; arch: string; portable: boolean };
type Manifest = { filename: string; version: string; os: string; arch: string; portable: boolean; sha256: string; signer: string; signature: string };
function sha(value: string) { return createHash("sha256").update(value).digest("hex"); }
function sign(fields: Omit<Manifest,"signature">, secret: string) { return createHmac("sha256", secret).update(JSON.stringify(fields)).digest("hex"); }
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function verify(artifact: Artifact, manifest: Manifest, trustedSigners: Map<string,string>, target: { os: string; arch: string; portable: boolean }) {
  const secret = trustedSigners.get(manifest.signer); if (!secret) return { status: "Rejected", reason: "untrusted signer" } as const;
  const unsigned = { filename: manifest.filename, version: manifest.version, os: manifest.os, arch: manifest.arch, portable: manifest.portable, sha256: manifest.sha256, signer: manifest.signer };
  const expected = Buffer.from(sign(unsigned, secret), "hex"), received = Buffer.from(manifest.signature, "hex");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return { status: "Rejected", reason: "invalid signature" } as const;
  if (artifact.filename !== manifest.filename || artifact.version !== manifest.version || artifact.os !== manifest.os || artifact.arch !== manifest.arch || artifact.portable !== manifest.portable) return { status: "Rejected", reason: "artifact identity mismatch" } as const;
  if (manifest.os !== target.os || manifest.arch !== target.arch || manifest.portable !== target.portable) return { status: "Rejected", reason: "wrong deployment target" } as const;
  if (sha(artifact.bytes) !== manifest.sha256) return { status: "Rejected", reason: "digest mismatch" } as const;
  return { status: "Verified", digest: manifest.sha256 } as const;
}
const artifact: Artifact = { filename: "ckb_v0.210.0_aarch64-apple-darwin.zip", bytes: "deterministic-release-bytes", version: "0.210.0", os: "macos", arch: "arm64", portable: false };
const fields = { filename: artifact.filename, version: artifact.version, os: artifact.os, arch: artifact.arch, portable: artifact.portable, sha256: sha(artifact.bytes), signer: "release-key" };
const manifest: Manifest = { ...fields, signature: sign(fields, "trusted-public-fixture") }; const trust = new Map([["release-key", "trusted-public-fixture"]]);
assert(verify(artifact, manifest, trust, { os: "macos", arch: "arm64", portable: false }).status === "Verified", "Exact signed artifact should verify");
assert(verify({ ...artifact, bytes: "tampered" }, manifest, trust, { os: "macos", arch: "arm64", portable: false }).status === "Rejected", "Valid signature cannot bless changed bytes");
assert(verify(artifact, manifest, trust, { os: "linux", arch: "arm64", portable: false }).status === "Rejected", "Signed artifact for another platform must reject");
assert(verify(artifact, { ...manifest, filename: "lookalike.zip" }, trust, { os: "macos", arch: "arm64", portable: false }).status === "Rejected", "Changed signed metadata must reject");
console.log(`verified ${artifact.filename} sha256=${manifest.sha256}`);
