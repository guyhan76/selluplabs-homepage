// Runs the order API against a real SQLite database through a small stand-in
// for Cloudflare D1, with NICEPAY's answers scripted. Run: npm run test:worker
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createHash, createPublicKey, verify } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { handleApi } from "./inquiries.js";
import contact from "../contact.json" with { type: "json" };
import { KEEP, LAUNCH, PLANS, launchAmount, refundQuote } from "./orders.js";

function fakeD1() {
  const sqlite = new DatabaseSync(":memory:");
  const bindable = (v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v);
  const row = (r) => r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Uint8Array ? [...v] : v]));
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values.map(bindable)),
    first: async () => row(sqlite.prepare(sql).get(...args)) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...args).map(row) }),
    run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
    exec: () => sqlite.prepare(sql).run(...args),
  });
  return { sqlite, prepare: (sql) => statement(sql), batch: async (list) => list.map((s) => s.exec()) };
}

const ORIGIN = "https://www.selluplabs.com";
const NOW = Date.parse("2026-12-28T03:00:00Z");
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const SECRET = "secret-for-tests";
const sha = (text) => createHash("sha256").update(text).digest("hex");
const base = () => ({ DB: fakeD1(), ADMIN_PASSWORD: "correct horse" });
const withCard = (mode = "live") => ({ ...base(), NICEPAY_MODE: mode, NICEPAY_CLIENT_ID: "client-1", NICEPAY_SECRET_KEY: SECRET });

const send = (env, path, init = {}, now = NOW, headers = {}) =>
  handleApi(new Request(ORIGIN + path, { ...init, headers: { origin: ORIGIN, "cf-connecting-ip": "203.0.113.7", ...headers } }), env, now);
function orderForm(patch = {}, photos = [JPEG]) {
  const form = new FormData();
  const values = {
    requestId: crypto.randomUUID(), plan: "motion-4", method: "transfer", name: "테스트 상회", phone: "010-1234-5678",
    email: "a@example.com", product: "소금빵", points: "6개 9,900원", agree: "yes", rights: "yes", ...patch,
  };
  for (const [k, v] of Object.entries(values)) form.set(k, v);
  photos.forEach((bytes, i) => form.append("photos", new Blob([bytes], { type: "image/jpeg" }), `${i}.jpg`));
  return form;
}
const place = (env, patch, photos, now, headers) => send(env, "/api/orders", { method: "POST", body: orderForm(patch, photos) }, now, headers);
const row = (env, number) => env.DB.sqlite.prepare("SELECT * FROM orders WHERE number = ?").get(number);
async function admin(env) {
  const response = await send(env, "/api/admin/session", { method: "POST", body: JSON.stringify({ password: "correct horse" }) }, NOW, { "content-type": "application/json" });
  return { cookie: response.headers.get("set-cookie").split(";")[0] };
}
const patchOrder = (env, cookie, number, status) =>
  send(env, `/api/admin/orders/${number}`, { method: "PATCH", body: JSON.stringify({ status }) }, NOW, cookie);

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
function nicepay(...answers) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(init.body), authorization: init.headers.authorization });
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return new Response(typeof answer === "string" ? answer : JSON.stringify(answer));
  };
  return calls;
}
const approved = (number, amount) => ({ resultCode: "0000", status: "paid", orderId: number, amount, tid: "tid1" });
function comeBack(env, number, amount, patch = {}) {
  const values = {
    authResultCode: "0000", tid: "tid1", clientId: "client-1", orderId: number, amount: String(amount), authToken: "token",
    signature: sha("token" + "client-1" + amount + SECRET), ...patch,
  };
  // The card window posts from another site.
  return send(env, "/api/payments/nicepay/return", { method: "POST", body: new URLSearchParams(values) }, NOW, { origin: "https://pay.nicepay.co.kr" });
}
const webhook = (env, event, secret = SECRET) => {
  const body = { tid: "tid1", ediDate: "2026-12-28T12:00:00.000+0900", ...event };
  return send(env, "/api/payments/nicepay/webhook", {
    method: "POST",
    body: JSON.stringify({ ...body, signature: sha(`${body.tid}${body.amount}${body.ediDate}${secret}`) }),
  });
};
const where = (response) => new URL(response.headers.get("location")).searchParams.get("result");

test("a transfer order is saved with the server's price and handled by the owner", async () => {
  const env = base();
  const response = await place(env, { amount: "1" });
  assert.equal(response.status, 201);
  const { number, method } = await response.json();
  assert.match(number, /^S261228-[2-9A-Z]{6}$/);
  assert.equal(method, "transfer");
  assert.equal(row(env, number).amount, 196_000);
  assert.equal((await send(env, "/api/admin/orders")).status, 401);
  assert.equal((await send(env, `/api/admin/orders/${number}/photos/1`)).status, 401);
  const cookie = await admin(env);
  const list = await (await send(env, "/api/admin/orders", {}, NOW, cookie)).json();
  assert.equal(list.open, 1);
  assert.equal(list.orders[0].photos, 1);
  assert.ok(!("client_key" in list.orders[0]));
  const photo = await send(env, `/api/admin/orders/${number}/photos/1`, {}, NOW, cookie);
  assert.deepEqual(new Uint8Array(await photo.arrayBuffer()), JPEG);
  assert.equal((await patchOrder(env, cookie, number, "done")).status, 409, "not delivered before it is paid");
  assert.equal((await patchOrder(env, cookie, number, "paid")).status, 200);
  assert.ok(row(env, number).paid_at);
  assert.equal((await patchOrder(env, cookie, number, "done")).status, 200);
});

test("keeps up to ten photos and shows each one to the owner", async () => {
  const env = base();
  const { number } = await (await place(env, {}, Array(10).fill(JPEG))).json();
  const cookie = await admin(env);
  assert.equal((await send(env, `/api/admin/orders/${number}/photos/10`, {}, NOW, cookie)).status, 200);
});

test("checks input, photos, other sites, repeats and floods", async () => {
  const env = base();
  const fields = async (patch, photos) => (await (await place(env, patch, photos)).json()).fields;
  assert.deepEqual(await fields({ plan: "free" }), ["plan"]);
  assert.deepEqual(await fields({ plan: "constructor" }), ["plan"]);
  assert.deepEqual(await fields({ phone: "02-123-4567" }), ["phone"]);
  assert.deepEqual(await fields({ email: "no" }), ["email"]);
  assert.deepEqual(await fields({ product: " " }), ["product"]);
  assert.deepEqual(await fields({ agree: "" }), ["agree"]);
  assert.deepEqual(await fields({ rights: "" }), ["rights"]);
  assert.deepEqual(await fields({}, [new TextEncoder().encode("<svg onload=1>")]), ["photos"]);
  assert.deepEqual(await fields({}, Array(11).fill(JPEG)), ["photos"]);
  assert.equal((await place(env, {}, [], NOW, { origin: "https://evil.example" })).status, 403);
  assert.equal((await place(env, { method: "card" })).status, 409, "card is off without settings");
  const requestId = crypto.randomUUID();
  const first = await (await place(env, { requestId }, [])).json();
  assert.equal((await (await place(env, { requestId }, [])).json()).number, first.number);
  assert.equal(env.DB.sqlite.prepare("SELECT COUNT(*) AS n FROM orders").get().n, 1);
  for (let i = 0; i < 7; i += 1) assert.equal((await place(env)).status, 201);
  assert.equal((await place(env)).status, 429);
});

test("a card order is approved once, for the saved amount", async () => {
  const env = withCard();
  const { number, payment } = await (await place(env, { method: "card", plan: "motion-1" })).json();
  assert.equal(payment.amount, 49_500);
  assert.equal(payment.orderId, number);
  assert.equal(payment.returnUrl, `${ORIGIN}/api/payments/nicepay/return`);
  assert.ok(!JSON.stringify(payment).includes(SECRET));
  const calls = nicepay(approved(number, 49_500));
  const response = await comeBack(env, number, 49_500);
  assert.equal(response.status, 303);
  assert.equal(where(response), "paid");
  assert.equal(calls[0].url, "https://api.nicepay.co.kr/v1/payments/tid1");
  assert.deepEqual(calls[0].body, { amount: 49_500 });
  assert.equal(calls[0].authorization, "Basic " + btoa("client-1:" + SECRET));
  assert.equal(row(env, number).status, "paid");
  assert.equal(where(await comeBack(env, number, 49_500)), "paid", "a reload does not charge again");
  assert.equal(calls.length, 1);
  const cookie = await admin(env);
  assert.equal((await patchOrder(env, cookie, number, "cancelled")).status, 409, "card refunds come from NICEPAY");
});

test("forged, changed or refused card results are never approved", async () => {
  const env = withCard();
  const { number } = await (await place(env, { method: "card", plan: "motion-8" })).json();
  const calls = nicepay({ resultCode: "3011", resultMsg: "refused" });
  for (const patch of [
    { authResultCode: "9999" },
    { signature: "0".repeat(64) },
    { amount: "100", signature: sha("token" + "client-1" + "100" + SECRET) },
    { orderId: "S261228-AAAAAA" },
    { tid: "../../cancel" },
  ])
    assert.equal(where(await comeBack(env, number, 380_000, patch)), "failed");
  assert.equal(calls.length, 0);
  assert.equal(where(await comeBack(env, number, 380_000)), "failed");
  assert.equal(calls.length, 1);
  assert.equal(row(env, number).status, "awaiting");
});

test("an unclear approval is undone, or left for the owner to check", async () => {
  const env = withCard();
  const order = async () => (await (await place(env, { method: "card", plan: "motion-1" })).json()).number;
  const a = await order();
  const calls = nicepay(new Error("timeout"), { resultCode: "0000" });
  assert.equal(where(await comeBack(env, a, 49_500)), "failed");
  assert.equal(calls[1].url, "https://api.nicepay.co.kr/v1/payments/netcancel");
  assert.deepEqual(calls[1].body, { orderId: a });
  assert.equal(row(env, a).status, "cancelled");
  const b = await order();
  nicepay("<html>502</html>", new Error("timeout"));
  assert.equal(where(await comeBack(env, b, 49_500)), "check");
  assert.equal(row(env, b).status, "check");
  const c = await order();
  nicepay({ ...approved(c, 49_500), amount: 100 });
  assert.equal(where(await comeBack(env, c, 49_500)), "check");
  assert.equal((await patchOrder(env, await admin(env), c, "paid")).status, 200);
});

test("signed webhooks settle payments and refunds; others change nothing", async () => {
  const env = withCard();
  const { number } = await (await place(env, { method: "card", plan: "motion-4" })).json();
  const paid = { orderId: number, status: "paid", amount: 196_000, balanceAmt: 196_000 };
  const forged = await webhook(env, paid, "wrong");
  assert.equal(await forged.text(), "OK");
  assert.match(forged.headers.get("content-type"), /text\/html/);
  assert.equal(row(env, number).status, "awaiting");
  await webhook(env, paid);
  assert.equal(row(env, number).status, "awaiting", "nothing was approved for this order yet");
  nicepay("<html>502</html>", new Error("timeout"));
  assert.equal(where(await comeBack(env, number, 196_000)), "check");
  await webhook(env, { ...paid, amount: 1 });
  await webhook(env, { ...paid, tid: "from-another-order" });
  assert.equal(row(env, number).status, "check");
  await webhook(env, paid);
  assert.equal(row(env, number).status, "paid");
  await webhook(env, { ...paid, status: "partialCancelled", balanceAmt: 147_000 });
  assert.equal(row(env, number).refunded, 49_000);
  await webhook(env, { ...paid, status: "cancelled", balanceAmt: 0 });
  assert.equal(row(env, number).status, "cancelled");
  assert.equal(row(env, number).refunded, 196_000);
  await webhook(env, paid);
  assert.equal(row(env, number).status, "cancelled", "a late message does not revive it");
  assert.equal(await (await send(env, "/api/payments/nicepay/webhook", { method: "POST", body: "not json" })).text(), "OK");
});

test("late or repeated refund messages never lower what was refunded", async () => {
  const env = withCard();
  const { number } = await (await place(env, { method: "card", plan: "motion-4" })).json();
  nicepay(approved(number, 196_000));
  await comeBack(env, number, 196_000);
  const event = { orderId: number, amount: 196_000 };
  const part = () => webhook(env, { ...event, status: "partialCancelled", balanceAmt: 147_000 });
  await part();
  await part();
  assert.equal(row(env, number).refunded, 49_000, "the same message twice is one refund");
  for (let i = 0; i < 2; i += 1) await webhook(env, { ...event, status: "cancelled", balanceAmt: 0 });
  await part();
  assert.equal(row(env, number).refunded, 196_000);
  assert.equal(row(env, number).status, "cancelled");
});

test("a refund follows the terms: all before approval, the rest after it", () => {
  const due = (plan, approved, reason, count, patch = {}) =>
    refundQuote({ plan, amount: PLANS[plan].amount, refunded: 0, approved_at: approved ? "x" : null, ...patch }, reason, count)?.due;
  for (const plan of Object.keys(PLANS)) {
    const { amount, units, format } = PLANS[plan];
    assert.equal(due(plan, false, "change", units), amount, `${plan}: before approval`);
    assert.equal(due(plan, true, "change", units), 0, `${plan}: everything started`);
    assert.equal(due(plan, true, "change", 0), ["carousel", "detail"].includes(format) ? 0 : amount, `${plan}: nothing started`);
    assert.equal(due(plan, true, "company", 0), amount, `${plan}: we could not make it`);
  }
  assert.equal(due("motion-4", true, "change", 1), 147_000);
  assert.equal(due("motion-8", true, "change", 3), 237_500);
  assert.equal(due("onepage-5", true, "change", 2, { amount: launchAmount("onepage-5") }), 72_000, "from the price actually paid");
  assert.equal(due("onepage-5", true, "change", 2, { amount: 100_001 }), 60_001, "parts of a won go to the customer");
  assert.equal(due("motion-4", true, "change", 1, { refunded: 49_000 }), 98_000, "less what was refunded before");
  assert.equal(due("motion-4", false, "change", 0, { status: "done" }), 0, "a delivered order was approved and made");
  assert.equal(due("motion-4", false, "company", 3, { status: "done" }), 49_000, "but a faulty piece is refunded");
  for (const [reason, count] of [["other", 0], ["change", -1], ["change", 5], ["change", 1.5], ["change", "1"]])
    assert.equal(due("motion-4", true, reason, count), undefined);
});

test("the owner records an approval and one refund, with how it was worked out", async () => {
  const env = base();
  const cookie = await admin(env);
  const { number } = await (await place(env)).json(); // motion-4, 196,000 won
  const call = (path, method = "GET", body, headers = cookie) =>
    send(env, `/api/admin/orders/${number}${path}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) }, NOW, headers);
  assert.equal((await call("/approval", "POST")).status, 409, "not before it is paid");
  assert.equal((await call("/refund?reason=change&count=0")).status, 409);
  await patchOrder(env, cookie, number, "paid");
  assert.equal((await call("/refund?reason=change&count=0", "GET", null, {})).status, 401);
  assert.equal((await call("/refund", "POST", {}, { ...cookie, origin: "https://evil.example" })).status, 403);
  assert.equal((await patchOrder(env, cookie, number, "cancelled")).status, 409, "a paid order is cancelled by its refund");
  const before = await (await call("/refund?reason=change&count=0")).json();
  assert.equal(before.due, 196_000);
  assert.equal((await call("/approval", "POST")).status, 200);
  assert.equal((await call("/approval", "POST")).status, 409);
  const ask = (quote, count) => call("/refund", "POST", { reason: "change", count, due: quote.due, refunded: quote.refunded, approved: quote.approved });
  assert.equal((await ask(before, 0)).status, 409, "even when the amount is the same");
  assert.equal((await ask(before, 1)).status, 409, "the amount seen before the approval no longer holds");
  assert.equal((await call("/refund?reason=change&count=")).status, 400);
  const quote = await (await call("/refund?reason=change&count=1")).json();
  assert.deepEqual([quote.keptAmount, quote.due], [49_000, 147_000]);
  const answers = await Promise.all([ask(quote, 1), ask(quote, 1)]);
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 409], "two presses are one refund");
  assert.equal(row(env, number).refunded, 147_000);
  assert.equal(row(env, number).status, "paid", "the piece already started is still delivered");
  const [listed] = (await (await send(env, "/api/admin/orders", {}, NOW, cookie)).json()).orders;
  assert.deepEqual([JSON.parse(listed.refund_note).keptAmount, listed.units, listed.format], [49_000, 4, "motion"]);
  assert.equal((await patchOrder(env, cookie, number, "done")).status, 200);
  // That last piece turned out faulty: the rest goes back and the order closes.
  const rest = await (await call("/refund?reason=company&count=0")).json();
  assert.equal(rest.due, 49_000);
  assert.equal((await call("/refund", "POST", { reason: "company", count: 0, due: 49_000, refunded: 147_000, approved: true })).status, 200);
  assert.equal(row(env, number).status, "cancelled");
  assert.equal(row(env, number).refunded, 196_000);
});

test("card refunds are worked out here but recorded only by NICEPAY", async () => {
  const env = withCard();
  const { number } = await (await place(env, { method: "card", plan: "motion-4" })).json();
  nicepay(approved(number, 196_000));
  await comeBack(env, number, 196_000);
  const cookie = await admin(env);
  const path = `/api/admin/orders/${number}/refund`;
  assert.equal((await (await send(env, `${path}?reason=change&count=0`, {}, NOW, cookie)).json()).due, 196_000);
  const body = JSON.stringify({ reason: "change", count: 0, due: 196_000, refunded: 0, approved: false });
  assert.equal((await send(env, path, { method: "POST", body }, NOW, cookie)).status, 200);
  assert.equal(JSON.parse(row(env, number).refund_note).due, 196_000);
  assert.equal(row(env, number).refunded, 0, "only how it was worked out is kept");
  assert.equal(row(env, number).status, "paid");
  await webhook(env, { orderId: number, amount: 196_000, status: "cancelled", balanceAmt: 0 });
  assert.equal(row(env, number).refunded, 196_000);
  assert.equal((await send(env, path, { method: "POST", body }, NOW, cookie)).status, 409);
});

test("paying again replaces the first card window, never a payment under way", async () => {
  const env = withCard();
  const requestId = crypto.randomUUID();
  const again = (patch) => place(env, { method: "card", plan: "motion-1", ...patch });
  const first = (await (await again({ requestId })).json()).number;
  const next = crypto.randomUUID();
  const second = (await (await again({ requestId: next, replaces: requestId })).json()).number;
  const calls = nicepay(approved(second, 49_500));
  assert.equal(where(await comeBack(env, first, 49_500)), "failed", "the old window cannot charge");
  assert.equal(calls.length, 0);
  assert.equal(where(await comeBack(env, second, 49_500)), "paid");
  const third = await again({ replaces: next });
  assert.equal(third.status, 409);
  assert.equal((await third.json()).error, "in_payment");
});

test("the owner cannot settle an order while its approval is under way", async () => {
  const env = withCard();
  const { number } = await (await place(env, { method: "card", plan: "motion-1" })).json();
  const cookie = await admin(env);
  const set = (iso) =>
    env.DB.sqlite.prepare("UPDATE orders SET status = 'approving', updated_at = ? WHERE number = ?").run(iso, number);
  set(new Date(NOW - 30_000).toISOString());
  assert.equal((await patchOrder(env, cookie, number, "cancelled")).status, 409);
  set(new Date(NOW - 180_000).toISOString());
  assert.equal((await patchOrder(env, cookie, number, "cancelled")).status, 200);
});

test("the KakaoTalk address is empty or a channel chat", () => {
  assert.match(contact.kakaoChatUrl, /^(https:\/\/pf\.kakao\.com\/_\w+(\/chat)?)?$/);
});

test("test keys use the sandbox and are marked as test orders", async () => {
  const env = withCard("test");
  assert.deepEqual(await (await send(env, "/api/orders/options")).json(), { card: "test", kakao: contact.kakaoChatUrl, bank: Boolean(contact.bank.account), launchLeft: LAUNCH.orders });
  assert.deepEqual(await (await send(base(), "/api/orders/options")).json(), { card: "off", kakao: contact.kakaoChatUrl, bank: Boolean(contact.bank.account), launchLeft: LAUNCH.orders });
  const { number } = await (await place(env, { method: "card", plan: "motion-1" })).json();
  const calls = nicepay(approved(number, 49_500));
  await comeBack(env, number, 49_500);
  assert.match(calls[0].url, /^https:\/\/sandbox-api\.nicepay\.co\.kr\//);
  assert.equal(row(env, number).mode, "test");
});

test("keeps photos and orders only as long as the privacy policy says", async () => {
  const env = base();
  const DAY = 86_400_000;
  const at = async (days, patch, sql) => {
    const { number } = await (await place(env, patch, [JPEG], NOW - days * DAY)).json();
    if (sql) env.DB.sqlite.prepare(`UPDATE orders SET ${sql} WHERE number = ?`).run(number);
    return number;
  };
  const veryOld = await at(KEEP.paidDays + 1, {}, "status = 'done', paid_at = 'x'");
  const unpaidOld = await at(KEEP.unpaidDays + 1);
  const paidOld = await at(KEEP.unpaidDays + 1, {}, "status = 'done', paid_at = 'x'");
  const abandoned = await at(KEEP.abandonedDays + 1, {}, "status = 'awaiting'");
  const recent = await at(KEEP.photosDays - 1);
  await send(env, "/api/admin/orders", {}, NOW, await admin(env));
  for (const gone of [veryOld, unpaidOld, abandoned]) assert.equal(row(env, gone), undefined);
  for (const kept of [paidOld, recent]) assert.ok(row(env, kept));
  const photos = env.DB.sqlite.prepare("SELECT number FROM order_photos").all().map((r) => r.number);
  assert.deepEqual(photos, [recent]);
  assert.equal(row(env, recent).client_key, "");
  assert.equal(Object.keys(PLANS).length, 10);
});

test("new orders and inquiries alert the owner's devices, without customer details", async () => {
  const env = withCard();
  const cookie = { ...(await admin(env)), "content-type": "application/json" };
  const alerts = (method, endpoint, headers = cookie) =>
    send(env, "/api/admin/alerts", { method, ...(endpoint ? { body: JSON.stringify({ endpoint }) } : {}) }, NOW, headers);
  assert.equal((await alerts("GET", "", {})).status, 401);
  const { publicKey } = await (await alerts("GET")).json();
  assert.equal((await (await alerts("GET")).json()).publicKey, publicKey, "the key stays the same");
  for (const bad of ["http://fcm.googleapis.com/x", "https://evil.example/x", "https://fcm.googleapis.com.evil.example/x", "x"])
    assert.equal((await alerts("POST", bad)).status, 400);
  const pushes = [];
  let status = 201;
  const answers = [];
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("nicepay")) return new Response(JSON.stringify(answers.shift()));
    pushes.push({ url: String(url), init });
    return new Response(null, { status });
  };
  const phone = "https://fcm.googleapis.com/fcm/send/abc";
  assert.deepEqual(await (await alerts("POST", phone)).json(), { ok: true, sent: true, status: 201, kept: true });
  const devices = () => env.DB.sqlite.prepare("SELECT COUNT(*) AS n FROM alert_devices").get().n;
  const quietly = () =>
    send(env, "/api/admin/alerts", { method: "POST", body: JSON.stringify({ endpoint: phone, quiet: true }) }, NOW, cookie);
  status = 503;
  assert.deepEqual(await (await alerts("POST", phone)).json(), { ok: true, sent: false, status: 503, kept: true });
  assert.equal(devices(), 1);
  status = 410;
  assert.deepEqual(await (await alerts("POST", phone)).json(), { ok: true, sent: false, status: 410, kept: false });
  assert.equal(devices(), 0);
  status = 201;
  pushes.length = 1;
  assert.deepEqual(await (await quietly()).json(), { ok: true });
  assert.equal(devices(), 1, "a device the server lost is added again");
  assert.equal(pushes.length, 1, "without another alert");
  const work = [];
  const post = (path, body) =>
    handleApi(new Request(ORIGIN + path, { method: "POST", body, headers: { origin: ORIGIN } }), env, NOW, (w) => work.push(w));
  await post("/api/orders", orderForm());
  await Promise.all(work);
  assert.equal(pushes.length, 2);
  assert.equal(pushes[1].url, phone);
  assert.equal(pushes[1].init.body, undefined);
  const [, token, key] = pushes[1].init.headers.authorization.match(/^vapid t=(\S+), k=(\S+)$/);
  assert.equal(key, publicKey);
  const raw = Buffer.from(key, "base64url");
  const jwk = { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") };
  const [head, claims, signature] = token.split(".");
  assert.ok(
    verify("sha256", Buffer.from(`${head}.${claims}`), { key: createPublicKey({ key: jwk, format: "jwk" }), dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")),
  );
  assert.equal(JSON.parse(Buffer.from(claims, "base64url")).aud, "https://fcm.googleapis.com");
  const { number } = await (await post("/api/orders", orderForm({ method: "card", plan: "motion-1" }))).json();
  assert.equal(work.length, 1, "opening the card window is not an order yet");
  answers.push(approved(number, 49_500));
  status = 410;
  const amount = "49500";
  const form = new FormData();
  const back = { authResultCode: "0000", tid: "tid1", clientId: "client-1", orderId: number, amount, authToken: "token", signature: sha("token" + "client-1" + amount + SECRET) };
  for (const [k, v] of Object.entries(back)) form.set(k, v);
  assert.equal(where(await post("/api/payments/nicepay/return", form)), "paid");
  await Promise.all(work);
  assert.equal(pushes.length, 3);
  status = 201;
  await alerts("POST", phone);
  const inquiry = (name) =>
    handleApi(
      new Request(ORIGIN + "/api/inquiries", {
        method: "POST",
        body: JSON.stringify({ name, phone: "010-1234-5678", type: "service", message: "제작 문의입니다" }),
        headers: { origin: ORIGIN, "content-type": "application/json" },
      }),
      env, NOW, (w) => work.push(w),
    );
  assert.equal((await inquiry("")).status, 400);
  assert.equal((await inquiry("테스트 상회")).status, 201);
  await Promise.all(work);
  assert.equal(pushes.length, 5, "one first alert for the device, one for the saved inquiry");
  status = 410;
  await inquiry("테스트 상회");
  await Promise.all(work);
  assert.equal(env.DB.sqlite.prepare("SELECT COUNT(*) AS n FROM alert_devices").get().n, 0, "a gone device is forgotten");
});

test("every format is priced by the server, and the launch offer is limited to ten image orders", async () => {
  const env = base();
  const prices = { "onepage-1": 33_000, "carousel-5": 99_000, "detail-10m": 495_000 };
  for (const [plan, amount] of Object.entries(prices)) {
    const { number } = await (await place(env, { plan, size: { onepage: "onepage-feed", carousel: "carousel-feed", detail: "detail-both" }[PLANS[plan].format] })).json();
    assert.equal(row(env, number).amount, amount, plan);
  }
  // The launch price is 20% off, rounded to 100 won, and the owner sees it.
  const first = await (await place(env, { plan: "detail-6", size: "detail-store", launch: "yes" })).json();
  assert.equal(row(env, first.number).amount, 158_400);
  const cookie = await admin(env);
  const list = await (await send(env, "/api/admin/orders", {}, NOW, cookie)).json();
  assert.equal(list.orders.find((o) => o.number === first.number).planName, "상세페이지 6섹션 (런칭 특가)");
  // Motion ads are not part of the offer.
  assert.equal((await place(env, { plan: "motion-1", launch: "yes" })).status, 400);
  // Ten in all, counted on the server; a cancelled one frees its place.
  for (let i = 1; i < LAUNCH.orders; i += 1)
    assert.equal((await place(env, { plan: "onepage-1", size: "onepage-feed", launch: "yes" }, [JPEG], NOW + i * 3_600_000)).status, 201);
  assert.equal((await (await send(env, "/api/orders/options")).json()).launchLeft, 0);
  const full = await place(env, { plan: "carousel-5", size: "carousel-feed", launch: "yes" }, [JPEG], NOW + 20 * 3_600_000);
  assert.equal(full.status, 409);
  assert.equal((await full.json()).error, "launch_full");
  assert.equal((await patchOrder(env, cookie, first.number, "cancelled")).status, 200);
  assert.equal((await (await send(env, "/api/orders/options")).json()).launchLeft, 1);
  assert.equal(PLANS["onepage-1"].format, "onepage");
});

test("picture orders keep their size, also in a table made before sizes existed", async () => {
  const env = base();
  await place(env, {});
  for (const name of ["size", "approved_at", "refund_note"]) env.DB.sqlite.exec(`ALTER TABLE orders DROP COLUMN ${name}`);
  const old = { ...env, DB: { ...env.DB } }; // a new connection to the same data
  const fields = async (patch) => (await (await place(old, patch)).json()).fields;
  assert.deepEqual(await fields({ plan: "onepage-1" }), ["size"]);
  assert.deepEqual(await fields({ plan: "onepage-1", size: "carousel-feed" }), ["size"]);
  assert.deepEqual(await fields({ plan: "carousel-5", size: "carousel-other", sizeNote: " " }), ["sizeNote"]);
  const saved = async (patch) => row(old, (await (await place(old, patch)).json()).number).size;
  assert.equal(await saved({ plan: "onepage-1", size: "onepage-story" }), "인스타 스토리·릴스 광고 (9:16, 1080×1920)");
  assert.equal(await saved({ plan: "carousel-5", size: "carousel-other", sizeNote: "카페24 배너" }), "기타: 카페24 배너");
  assert.deepEqual(await fields({ plan: "detail-6" }), ["size"]);
  assert.equal(await saved({ plan: "motion-1", size: "onepage-feed" }), "");
  const list = await (await send(old, "/api/admin/orders", {}, NOW, await admin(old))).json();
  assert.equal(list.orders.length, 4);
  assert.ok(list.orders.some((order) => order.size === "기타: 카페24 배너"));
});

test("a customer who is given an order number always has a saved order", async () => {
  const env = base();
  // Browsers once filled a hidden field here, and those orders were thrown away.
  const response = await place(env, { website: "filled by the browser" });
  assert.equal(response.status, 201);
  assert.equal(row(env, (await response.json()).number)?.status, "new");
});

test("a transfer order is answered with the bank account once one is set", async () => {
  const answer = await (await place(base(), { plan: "motion-1" })).json();
  assert.deepEqual(answer.bank, contact.bank.account ? contact.bank : undefined);
  assert.equal(answer.amount, contact.bank.account ? 49_500 : undefined);
});
