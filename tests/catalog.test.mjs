import assert from "node:assert/strict";
import test from "node:test";

const product = (id) => ({
  id,
  title: `Product ${id}`,
  price: 1,
  description: "Text",
  category: "bags",
  image: "https://example.com/1.png",
  rating: { rate: 4, count: 2 },
});

test("a lost load never blocks later visitors; results stay fresh for 5 minutes and survive an outage", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
  globalThis.useRuntimeConfig = () => ({ fakeStoreApiBase: "https://upstream.test" });
  let calls = 0;
  let answer = () => new Promise(() => {});
  globalThis.$fetch = (url) => {
    calls++;
    return answer(new URL(url).pathname);
  };
  t.after(() => {
    delete globalThis.$fetch;
    delete globalThis.useRuntimeConfig;
  });
  const { getCatalog, getProduct } = await import("../server/utils/catalog.ts");

  // Workers cancels the upstream request when its visitor leaves: it never settles.
  void getCatalog({});
  void getProduct({}, 7);
  answer = async (path) => {
    if (path === "/products") return [product(1)];
    if (path === "/products/categories") return ["bags"];
    return product(Number(path.split("/").pop()));
  };
  assert.equal((await getCatalog({})).products.length, 1);
  assert.equal((await getProduct({}, 7)).id, 7);

  calls = 0;
  await getCatalog({});
  await getProduct({}, 7);
  assert.equal(calls, 0);

  t.mock.timers.tick(5 * 60_000);
  await getProduct({}, 7);
  assert.equal(calls, 1);

  // An outage: the old copy, without asking the upstream again on every request.
  answer = async () => {
    throw new Error("Unavailable");
  };
  assert.equal((await getCatalog({})).products.length, 1);
  calls = 0;
  await getCatalog({});
  assert.equal(calls, 0);
  t.mock.timers.tick(24 * 60 * 60_000);
  await assert.rejects(getCatalog({}), (error) => error.statusCode === 502);
});
