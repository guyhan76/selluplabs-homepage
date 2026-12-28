// Runs the inquiry API against a real SQLite database through a small
// stand-in for Cloudflare D1. Run with: npm run test:worker
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { handleApi, RETENTION_DAYS } from "./inquiries.js";

function fakeD1() {
  const sqlite = new DatabaseSync(":memory:");
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
    exec: () => sqlite.prepare(sql).run(...args),
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    batch: async (statements) => statements.map((s) => s.exec()),
  };
}

const ORIGIN = "https://www.selluplabs.com";
const NOW = Date.parse("2026-12-10T03:00:00Z");
const good = {
  name: "테스트 상회",
  phone: "010-1234-5678",
  email: "",
  type: "website",
  message: "홈페이지 제작 상담을 받고 싶어요.",
  language: "ko",
  website: "",
};

const call = (env, path, { method = "GET", body, cookie, ip = "203.0.113.7", origin = ORIGIN, now = NOW } = {}) =>
  handleApi(
    new Request(ORIGIN + path, {
      method,
      headers: {
        ...(body ? { "content-type": "application/json" } : {}),
        ...(cookie ? { cookie } : {}),
        ...(origin ? { origin } : {}),
        "cf-connecting-ip": ip,
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
    now,
  );

async function signIn(env) {
  const response = await call(env, "/api/admin/session", { method: "POST", body: { password: "correct horse" } });
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly; Secure; SameSite=Strict/);
  return cookie.split(";")[0];
}

test("saves a valid inquiry and the admin can read, close and delete it", async () => {
  const env = { DB: fakeD1(), ADMIN_PASSWORD: "correct horse" };
  assert.equal((await call(env, "/api/inquiries", { method: "POST", body: good })).status, 201);
  const cookie = await signIn(env);
  const list = await (await call(env, "/api/admin/inquiries", { cookie })).json();
  assert.equal(list.inquiries.length, 1);
  assert.equal(list.inquiries[0].name, "테스트 상회");
  assert.equal(list.inquiries[0].status, "new");
  assert.equal(list.counts.new, 1);
  assert.equal(list.retentionDays, RETENTION_DAYS);
  assert.ok(!("client_key" in list.inquiries[0]), "the IP hash is never sent to the browser");
  const id = list.inquiries[0].id;
  assert.equal((await call(env, `/api/admin/inquiries/${id}`, { method: "PATCH", body: { status: "done" }, cookie })).status, 200);
  const done = await (await call(env, "/api/admin/inquiries?status=done", { cookie })).json();
  assert.equal(done.inquiries.length, 1);
  assert.ok(done.inquiries[0].handled_at);
  assert.equal((await call(env, `/api/admin/inquiries/${id}`, { method: "DELETE", cookie })).status, 200);
  const after = await (await call(env, "/api/admin/inquiries", { cookie })).json();
  assert.equal(after.inquiries.length, 0);
});

test("rejects invalid input and needs a phone number or an email", async () => {
  const env = { DB: fakeD1(), ADMIN_PASSWORD: "x" };
  const bad = async (patch) => (await call(env, "/api/inquiries", { method: "POST", body: { ...good, ...patch } })).json();
  assert.deepEqual((await bad({ phone: "", email: "" })).fields, ["contact"]);
  assert.deepEqual((await bad({ email: "not-an-email" })).fields, ["email"]);
  assert.deepEqual((await bad({ phone: "abc" })).fields, ["phone"]);
  assert.deepEqual((await bad({ phone: "010------" })).fields, ["phone"]);
  assert.deepEqual((await bad({ message: " " })).fields, ["message"]);
  assert.deepEqual((await bad({ type: "spam" })).fields, ["type"]);
  assert.deepEqual((await bad({ name: " " })).fields, ["name"]);
  assert.deepEqual((await bad({ name: "가".repeat(101) })).fields, ["name"]);
  assert.equal((await call(env, "/api/inquiries", { method: "POST", body: { ...good, phone: "", email: "a@b.co" } })).status, 201);
  assert.equal((await call(env, "/api/inquiries", { method: "POST", body: { ...good, message: "가격?" } })).status, 201, "a short question is a real inquiry");
});

test("keeps every accepted inquiry, and refuses other sites and floods", async () => {
  const env = { DB: fakeD1(), ADMIN_PASSWORD: "x" };
  assert.equal((await call(env, "/api/inquiries", { method: "POST", body: good, ip: "192.0.2.9" })).status, 201);
  assert.equal((await call(env, "/api/inquiries", { method: "POST", body: { ...good, website: "filled by the browser" }, ip: "192.0.2.9" })).status, 201);
  assert.equal(env.DB.sqlite.prepare("SELECT COUNT(*) AS n FROM inquiries").get().n, 2, "an extra field never drops an inquiry");
  assert.equal((await call(env, "/api/inquiries", { method: "POST", body: good, origin: "https://evil.example" })).status, 403);
  for (let i = 0; i < 5; i += 1)
    assert.equal((await call(env, "/api/inquiries", { method: "POST", body: good, now: NOW + i })).status, 201);
  assert.equal((await call(env, "/api/inquiries", { method: "POST", body: good, now: NOW + 10 })).status, 429);
  assert.equal((await call(env, "/api/inquiries", { method: "POST", body: good, ip: "198.51.100.1", now: NOW + 10 })).status, 201);
  assert.equal((await call(env, "/api/inquiries", { method: "POST", body: good, now: NOW + 61 * 60_000 })).status, 201);
});

test("admin endpoints need the password, and repeated wrong passwords are blocked", async () => {
  const env = { DB: fakeD1(), ADMIN_PASSWORD: "correct horse" };
  assert.equal((await call(env, "/api/admin/inquiries")).status, 401);
  assert.equal((await call(env, "/api/admin/inquiries", { cookie: "sl_admin=9999999999999.forged" })).status, 401);
  for (let i = 0; i < 10; i += 1)
    assert.equal((await call(env, "/api/admin/session", { method: "POST", body: { password: "guess" + i } })).status, 401);
  assert.equal((await call(env, "/api/admin/session", { method: "POST", body: { password: "correct horse" } })).status, 429);
  const cookie = await signIn({ ...env, DB: env.DB }).catch(() => null);
  assert.equal(cookie, null, "still blocked from the same address");
  // A session expires, and changing the password signs everyone out.
  const fresh = { DB: fakeD1(), ADMIN_PASSWORD: "correct horse" };
  const session = await signIn(fresh);
  assert.equal((await call(fresh, "/api/admin/inquiries", { cookie: session, now: NOW + 13 * 3_600_000 })).status, 401);
  assert.equal((await call({ ...fresh, ADMIN_PASSWORD: "new password" }, "/api/admin/inquiries", { cookie: session })).status, 401);
});

test("deletes inquiries after the retention period and clears IP hashes after a day", async () => {
  const env = { DB: fakeD1(), ADMIN_PASSWORD: "correct horse" };
  await call(env, "/api/inquiries", { method: "POST", body: good, now: NOW - (RETENTION_DAYS + 1) * 86_400_000 });
  await call(env, "/api/inquiries", { method: "POST", body: good, now: NOW - 2 * 86_400_000 });
  const cookie = await signIn(env);
  const list = await (await call(env, "/api/admin/inquiries", { cookie })).json();
  assert.equal(list.inquiries.length, 1, "the year-old inquiry is gone");
  const keys = env.DB.sqlite.prepare("SELECT client_key FROM inquiries").all();
  assert.deepEqual(keys.map((r) => r.client_key), [""]);
});

test("reports clearly when storage or the admin password is not set up", async () => {
  assert.equal((await call({}, "/api/inquiries", { method: "POST", body: good })).status, 503);
  const noPassword = await call({ DB: fakeD1() }, "/api/admin/inquiries");
  assert.equal(noPassword.status, 503);
  assert.equal((await noPassword.json()).error, "not_configured");
});
