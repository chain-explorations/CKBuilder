// Lesson 74 - Bind compatibility and assume-valid targets to one chain.
type Chain = "mainnet" | "testnet" | "preview" | "dev";
type ChainPolicy = { chain: Chain; consensus: "ckb2023"; activationEpoch: number; minimumVersion?: string; assumeValid?: string };
type Observation = { chain: Chain; consensus: string; epoch: number; checkpointHash?: string; checkpointConfirmed: boolean };
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
function atLeast(actual: string, minimum: string) { if(!/^\d+\.\d+\.\d+$/.test(actual)||!/^\d+\.\d+\.\d+$/.test(minimum)) return false; const a=actual.split(".").map(Number), b=minimum.split(".").map(Number); for(let i=0;i<3;i++){ if(a[i]>b[i]) return true; if(a[i]<b[i]) return false; } return true; }
function admit(version: string, policy: ChainPolicy, observation: Observation) {
  if (observation.chain !== policy.chain) return { status: "Rejected", reason: "chain identity mismatch" } as const;
  if (observation.consensus !== policy.consensus || observation.epoch < policy.activationEpoch) return { status: "Rejected", reason: "consensus activation mismatch" } as const;
  if (policy.minimumVersion && !atLeast(version, policy.minimumVersion)) return { status: "Rejected", reason: "binary below chain minimum" } as const;
  if (policy.assumeValid && (observation.checkpointHash !== policy.assumeValid || !observation.checkpointConfirmed)) return { status: "Rejected", reason: "checkpoint mismatch or unconfirmed" } as const;
  return { status: "Compatible", chain: policy.chain, version } as const;
}
const mainnet: ChainPolicy = { chain: "mainnet", consensus: "ckb2023", activationEpoch: 12293, minimumVersion: "0.200.0", assumeValid: "0xfe1047b7c0c6da39e71774fbe0241668c134abd8ee89a10f4ff52b2d69d3c6c3" };
const observation: Observation = { chain: "mainnet", consensus: "ckb2023", epoch: 14000, checkpointHash: mainnet.assumeValid, checkpointConfirmed: true };
assert(admit("0.210.0", mainnet, observation).status === "Compatible", "v0.210.0 matches released mainnet compatibility data");
assert(admit("0.199.0", mainnet, observation).status === "Rejected", "Below-minimum binary must reject");
assert(admit("garbage", mainnet, observation).status === "Rejected", "Malformed version cannot bypass the minimum gate");
assert(admit("0.210.0", mainnet, { ...observation, chain: "testnet" }).status === "Rejected", "Testnet evidence cannot satisfy mainnet policy");
assert(admit("0.210.0", mainnet, { ...observation, checkpointHash: "0xwrong" }).status === "Rejected", "Wrong assume-valid target must reject");
assert(admit("0.210.0", mainnet, { ...observation, checkpointConfirmed: false }).status === "Rejected", "Unconfirmed checkpoint is not rollout evidence");
console.log("mainnet v0.210.0 compatibility and checkpoint evidence verified");
