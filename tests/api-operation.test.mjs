import assert from "node:assert/strict";
import test from "node:test";
import { reactive } from "vue";
import { useApiOperation } from "../app/composables/useApiOperation.ts";

globalThis.reactive = reactive;
globalThis.useI18n = () => ({ t: (key) => key });

test("empty responses remain visible until the next request or invalid input", async () => {
  const op = useApiOperation();
  assert.equal(op.state.result, null);
  await op.run(async () => []);
  assert.deepEqual(op.state.result, []);
  let calls = 0;
  await op.runWithJson("{", async () => ++calls);
  assert.equal(calls, 0);
  assert.equal(op.state.result, null);
  assert.equal(op.state.success, "");
  assert.equal(op.state.error, "api.errors.invalidJson");
});

test("a pending operation ignores duplicate submissions and recovers after failure", async () => {
  const op = useApiOperation();
  const pending = Promise.withResolvers();
  const first = op.run(() => pending.promise);
  let calls = 0;
  await op.run(async () => ++calls);
  await op.runWithJson("{", async () => ++calls);
  assert.equal(calls, 0);
  assert.equal(op.state.error, "");
  assert.equal(op.state.loading, true);
  pending.reject({ statusCode: 404 });
  await first;
  assert.equal(op.state.error, "api.errors.notFound (HTTP 404)");
  assert.equal(op.state.loading, false);
  await op.run(async () => 42);
  assert.equal(op.state.result, 42);
  assert.equal(op.state.error, "");
});
