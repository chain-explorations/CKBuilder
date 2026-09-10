// Lesson 71 - A node-global preimage only auto-fulfills locally terminated TLCs (Fiber PR #1651).
import { createHash } from "node:crypto";
type Tlc = { channelId: string; id: string; paymentHash: string; state: "Committed" | "Fulfilled" | "Failed"; downstream?: { channelId: string; tlcId: string }; waitingAddResult?: boolean; queuedRemoval?: boolean; removalReason?: string };
function hash(value: string) { return createHash("sha256").update(value).digest("hex"); }
function assert(value: unknown, message: string) { if (!value) throw new Error(message); }
type DownstreamResult = { channelId: string; tlcId: string; outcome: "Fulfilled" | "Failed" };
function mayAutoFulfill(tlc: Tlc, preimages: Map<string,string>) { return /^received:\d+$/.test(tlc.id) && tlc.state === "Committed" && preimages.has(tlc.paymentHash) && !tlc.waitingAddResult && !tlc.downstream && !tlc.queuedRemoval && !tlc.removalReason; }
function applyDownstreamResult(tlc: Tlc, result: DownstreamResult) { if (!tlc.downstream || tlc.state !== "Committed" || result.channelId !== tlc.downstream.channelId || result.tlcId !== tlc.downstream.tlcId) return false; tlc.state = result.outcome; return true; }
const preimage = "shared-invoice-secret", paymentHash = hash(preimage), preimages = new Map([[paymentHash, preimage]]);
const local: Tlc = { channelId: "final-hop", id: "received:4", paymentHash, state: "Committed" };
const forwarded: Tlc = { channelId: "upstream", id: "received:9", paymentHash, state: "Committed", downstream: { channelId: "downstream", tlcId: "offered:2" } };
const awaiting: Tlc = { channelId: "upstream-2", id: "received:10", paymentHash, state: "Committed", waitingAddResult: true };
const offeredLocal: Tlc = { channelId: "final-hop", id: "offered:4", paymentHash, state: "Committed" };
assert(mayAutoFulfill(local, preimages), "Locally terminated received TLC may use its exact stored preimage");
assert(!mayAutoFulfill(offeredLocal, preimages), "Offered TLC cannot auto-fulfill from a node-global preimage");
assert(!mayAutoFulfill(forwarded, preimages), "Global same-hash preimage cannot fulfill a forwarded TLC");
assert(!mayAutoFulfill(awaiting, preimages), "TLC awaiting downstream Add result cannot auto-fulfill");
assert(!applyDownstreamResult(structuredClone(forwarded), { channelId: "other", tlcId: "offered:2", outcome: "Fulfilled" }), "Unrelated downstream result cannot resolve upstream TLC");
assert(applyDownstreamResult(forwarded, { channelId: "downstream", tlcId: "offered:2", outcome: "Failed" }) && forwarded.state === "Failed", "Exact downstream removal result controls forwarded outcome");
assert(local.state === "Committed", "Sibling outcome cannot transfer across channel/TLC identity");
console.log("local termination eligible; forwarded and awaiting TLCs isolated; exact downstream failure applied");
