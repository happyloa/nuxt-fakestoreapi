import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";

const product = {
  id: 1,
  title: "Fjallraven Backpack",
  price: 109.95,
  description: "Travel bag",
  category: "men's clothing",
  image: "https://fakestoreapi.com/img/bag.jpg",
  rating: { count: 20, rate: 4 },
};
const user = {
  id: 2,
  username: "mor_2314",
  email: "demo@example.com",
  name: { firstname: "david", lastname: "morrison" },
  phone: "12345678",
  address: {
    city: "Taipei",
    street: "Main",
    number: 7,
    zipcode: "100",
    geolocation: { lat: "0", long: "0" },
  },
};
const cart = { id: 1, userId: 2, date: "2026-01-01", products: [{ productId: 1, quantity: 2 }] };
const data = {
  "/carts": [cart],
  "/carts/1": cart,
  "/users/2": user,
  "/users/3": { ...user, id: 3, username: "johnd" },
  "/users": [user],
  "/products": [product],
  "/products/categories": [product.category],
  "/products/1": product,
  "/products/2": { ...product, id: 2, title: "Curved Monitor (LC49HG90DMNXZA)" },
};
const upstream = createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  let body = "";
  for await (const chunk of req) body += chunk;
  const payload = body ? JSON.parse(body) : {};
  // Like Fake Store, reject bad credentials with a plain-text body.
  if (path === "/auth/login" && payload.password !== "83r5^_") {
    res.writeHead(401, { "Content-Type": "text/html" }).end("username or password is incorrect");
    return;
  }
  if (path === "/auth/login") {
    const claims = JSON.stringify({ sub: payload.username === "johnd" ? 3 : 2 });
    data[path] = { token: `header.${Buffer.from(claims).toString("base64url")}.signature` };
  }
  if (path === "/products/500") {
    res.writeHead(503, { "Content-Type": "text/html" }).end("<h1>Unavailable</h1>");
    return;
  }
  res.setHeader("Content-Type", "application/json");
  if (req.method === "POST" && path === "/products")
    res.end(JSON.stringify({ ...payload, id: 21 }));
  else if (req.method === "POST" && ["/users", "/carts"].includes(path)) res.end('{"id":11}');
  else if (req.method === "PATCH") res.end(JSON.stringify(payload));
  else res.end(JSON.stringify(data[path] ?? null));
});
upstream.listen(0, "127.0.0.1");
await once(upstream, "listening");
Object.assign(process.env, {
  HOST: "127.0.0.1",
  PORT: "4193",
  NUXT_SESSION_PASSWORD: randomUUID(),
  NUXT_FAKE_STORE_API_BASE: "http://127.0.0.1:" + upstream.address().port,
});
// Nitro only logs a failed listen, and the readiness check below would then be
// answered by whatever already owns the port. Fail instead.
process.on("uncaughtException", (error) => {
  console.error(error);
  process.exit(1);
});
await import("../scripts/start.mjs");
process.on("disconnect", () => process.exit());
const ready = await fetch("http://127.0.0.1:4193/login");
if (!ready.ok) throw new Error("Test server unavailable");
process.send("ready");
