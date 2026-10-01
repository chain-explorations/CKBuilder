import assert from "node:assert/strict";

type CustomRecords = Record<number, Uint8Array>;
type RouterRequest = { target: string; amount: bigint; customRecords?: CustomRecords };
type SendPaymentCommand = { target: string; amount: bigint; customRecords: CustomRecords };

const MAX_CUSTOM_RECORD_BYTES = 64;

function recordBytes(records: CustomRecords): number {
  return Object.values(records).reduce((total, value) => total + value.byteLength, 0);
}

function buildSendPaymentCommand(request: RouterRequest): SendPaymentCommand {
  const customRecords = request.customRecords ?? {};
  if (recordBytes(customRecords) > MAX_CUSTOM_RECORD_BYTES) {
    throw new Error("custom records exceed the teaching limit");
  }
  return { target: request.target, amount: request.amount, customRecords };
}

const metadata = {
  65_536: new TextEncoder().encode("order:ckb-21"),
  65_537: new Uint8Array([1, 2, 3]),
};
const command = buildSendPaymentCommand({ target: "node-c", amount: 21_000n, customRecords: metadata });
assert.deepEqual(command.customRecords, metadata);
assert.equal(recordBytes(command.customRecords), 15);

const empty = buildSendPaymentCommand({ target: "node-c", amount: 21_000n });
assert.deepEqual(empty.customRecords, {});

assert.throws(
  () =>
    buildSendPaymentCommand({
      target: "node-c",
      amount: 21_000n,
      customRecords: { 65_536: new Uint8Array(MAX_CUSTOM_RECORD_BYTES + 1) },
    }),
  /exceed/,
);

function faultyDefaultSpreadBuilder(request: RouterRequest): SendPaymentCommand {
  return { target: request.target, amount: request.amount, customRecords: {} };
}

const omittedByDefault = faultyDefaultSpreadBuilder({
  target: "node-c",
  amount: 21_000n,
  customRecords: metadata,
});
assert.notDeepEqual(omittedByDefault.customRecords, metadata);

console.log("Exercise 83 — routed custom records");
console.table([
  { case: "records copied", bytes: recordBytes(command.customRecords), outcome: "preserved" },
  { case: "records absent", bytes: recordBytes(empty.customRecords), outcome: "empty" },
  { case: "oversized records", bytes: MAX_CUSTOM_RECORD_BYTES + 1, outcome: "rejected" },
  { case: "default-spread omission", bytes: 0, outcome: "detectable loss" },
]);
console.log("PASS: routed sends preserve metadata and apply the same size boundary");
