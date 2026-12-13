import assert from "node:assert/strict";
import test from "node:test";
import { createPinia } from "pinia";
import { useProductsStore } from "../app/stores/products.ts";

test("a standalone product is cached by ID until the full catalog arrives", async (t) => {
  const store = useProductsStore(createPinia());
  store.details[2] = { id: 2, title: "Previous" };
  assert.equal(store.productById(2).title, "Previous");
  assert.equal(store.productById(3), undefined);
  assert.equal(store.catalogLoaded, false);

  const request = Promise.withResolvers();
  let calls = 0;
  globalThis.$fetch = () => { calls++; return request.promise; };
  t.after(() => { delete globalThis.$fetch; });
  const loading = store.loadCatalog();
  assert.equal(store.catalogLoaded, false);
  request.resolve({ products: [{ id: 2, title: "Current" }], categories: [] });
  await loading;
  assert.equal(store.catalogLoaded, true);
  assert.equal(store.productById(2).title, "Current");
  assert.deepEqual(store.details, {});
  await store.loadCatalog();
  assert.equal(calls, 1);
});

test("an error can be retried and a successful empty list is cached", async (t) => {
  const calls = new Map();
  const request = async (path) => {
    calls.set(path, (calls.get(path) ?? 0) + 1);
    if (calls.get(path) === 1) throw new Error("Unavailable");
    return path === "/users" ? [] : { products: [], categories: [] };
  };
  globalThis.$fetch = Object.assign(request, { create: () => request });
  t.after(() => { delete globalThis.$fetch; });
  const { useUsersStore } = await import("../app/stores/users.ts");
  const catalog = useProductsStore(createPinia());
  const users = useUsersStore(createPinia());
  for (const [load, ready] of [
    [catalog.loadCatalog, () => catalog.catalogLoaded],
    [users.loadUsers, () => users.loaded],
  ]) {
    await assert.rejects(load(), /Unavailable/);
    assert.equal(ready(), false);
    await load();
    assert.equal(ready(), true);
    await load();
  }
  assert.equal(calls.get("/api/catalog"), 2);
  assert.equal(calls.get("/users"), 2);
});
