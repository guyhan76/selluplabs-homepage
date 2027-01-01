// Made-to-order ads from /order/: one-page images, carousels, detail pages and
// 8-second motion ads. An order is saved first, then paid by bank
// transfer (the owner texts the account and marks it paid at /admin) or by card
// through NICEPAY's "server approval" window. The owner records the customer's
// approval of the draft; refundQuote() then works out what a refund comes to.
//
// Card settings live in the Cloudflare dashboard, never in this repository:
//   NICEPAY_MODE        "test" (sandbox) or "live"; card payment is off without it
//   NICEPAY_CLIENT_ID   client key, issued for the server approval model
//   NICEPAY_SECRET_KEY  secret key, Basic authentication
// In test mode the card option appears only at /order/?card=test, so customers
// never see it. Refunds are made in the NICEPAY merchant admin; its webhook
// (/api/payments/nicepay/webhook) records them here.

import contact from "../contact.json" with { type: "json" };
import { alertOwner } from "./alerts.js";
import { clean, clientKey, fromThisSite, json, minutesAgo, sameText, sha256 } from "./shared.js";

// The price list, VAT included. The page shows the same amounts
// (public/order/) and so does the made-to-order page (src/CustomOrderPage.tsx).
// units: how many separately made pieces an order holds, for partial refunds.
export const PLANS = {
  "onepage-1": { format: "onepage", name: "원페이지 이미지 1장", amount: 33_000, units: 1 },
  "onepage-5": { format: "onepage", name: "원페이지 이미지 5장", amount: 150_000, units: 5 },
  "carousel-5": { format: "carousel", name: "캐러셀 5장 1세트", amount: 99_000, units: 1 },
  "carousel-10": { format: "carousel", name: "캐러셀 10장 1세트", amount: 176_000, units: 1 },
  "detail-6": { format: "detail", name: "상세페이지 6섹션", amount: 198_000, units: 1 },
  "detail-10": { format: "detail", name: "상세페이지 10섹션", amount: 330_000, units: 1 },
  "detail-10m": { format: "detail", name: "상세페이지 10섹션 + 모션 2개", amount: 495_000, units: 1 },
  "motion-1": { format: "motion", name: "모션 광고 영상 1편", amount: 49_500, units: 1 },
  "motion-4": { format: "motion", name: "모션 광고 영상 4편 + 이미지 4장", amount: 196_000, units: 4 },
  "motion-8": { format: "motion", name: "모션 광고 영상 8편 + 이미지 8장", amount: 380_000, units: 8 },
};
// Where the pictures will be used, which decides their size (for a
// detail page, its width). Motion ads have one fixed size, so they carry none. The page lists the same.
export const SIZES = {
  "onepage-feed": "인스타 게시물·피드 광고 (4:5, 1080×1350)",
  "onepage-story": "인스타 스토리·릴스 광고 (9:16, 1080×1920)",
  "onepage-youtube": "유튜브 광고 (1.91:1, 1200×628)",
  "onepage-store": "스마트스토어·쿠팡 대표 이미지 (1:1, 1000×1000)",
  "onepage-other": "기타",
  "carousel-feed": "인스타 게시물·피드 광고 (4:5, 1080×1350)",
  "carousel-square": "인스타 정사각형 (1:1, 1080×1080)",
  "carousel-youtube": "유튜브 광고 (1:1, 1200×1200)",
  "carousel-other": "기타",
  "detail-store": "스마트스토어·G마켓·옥션 (가로 860px)",
  "detail-coupang": "쿠팡·11번가 (가로 780px)",
  "detail-both": "여러 채널에 함께 (같은 디자인을 860px·780px로 저장해 드려요)",
  "detail-other": "기타",
};
/* What a refund comes to under article 6-2 of the terms (public/terms).
   reason "change":  the customer changed their mind. Everything back before the
                     draft is approved; after that, all but the pieces already
                     started (count). A carousel or a detail page is made as one
                     piece, so nothing is left to refund once it is approved.
   reason "company": we could not make it, or could not put a fault right.
                     Everything but the pieces delivered as agreed (count).
   Parts of a won go to the customer. `due` leaves out what was refunded before. */
const REFUND_REASONS = ["change", "company"];
export function refundQuote(order, reason, count) {
  const plan = PLANS[order.plan];
  if (!plan || !REFUND_REASONS.includes(reason) || !Number.isInteger(count) || count < 0 || count > plan.units)
    return null;
  // Nothing is delivered before its draft is approved, so a delivered order was.
  const approved = Boolean(order.approved_at) || order.status === "done";
  let kept = count;
  if (reason === "change") {
    if (!approved) kept = 0;
    else if (order.status === "done" || plan.format === "carousel" || plan.format === "detail") kept = plan.units;
  }
  const keptAmount = Math.floor((order.amount * kept) / plan.units);
  const total = order.amount - keptAmount;
  return {
    reason,
    approved,
    amount: order.amount,
    units: plan.units,
    kept,
    keptAmount,
    total,
    refunded: order.refunded,
    due: Math.max(0, total - order.refunded),
  };
}
const sized = (plan) => PLANS[plan].format !== "motion";
/* Launch offer: 20% off the first ten image orders (not motion ads) whose
   customer agrees to be shown as a case with a short review. An order counts
   once it is placed by transfer or paid by card, and stops counting if it is
   cancelled. Set LAUNCH to null to end the offer. */
export const LAUNCH = { rate: 0.2, orders: 10 };
export const launchAmount = (plan) =>
  Math.round((PLANS[plan].amount * (1 - LAUNCH.rate)) / 100) * 100;
const launchPlan = (plan) => Boolean(LAUNCH) && PLANS[plan]?.format !== "motion";
const isLaunchOrder = (row) =>
  launchPlan(row.plan) && row.amount === launchAmount(row.plan) && row.amount !== PLANS[row.plan].amount;
const planName = (row) =>
  (PLANS[row.plan]?.name ?? row.plan) + (isLaunchOrder(row) ? " (런칭 특가)" : "");
async function launchLeft(db) {
  if (!LAUNCH) return 0;
  const rows = await db
    .prepare("SELECT plan, amount FROM orders WHERE mode = 'live' AND status NOT IN ('awaiting', 'cancelled')")
    .all();
  return Math.max(0, LAUNCH.orders - (rows.results || []).filter(isLaunchOrder).length);
}
// Effective date of the terms the customer agreed to (public/terms).
export const TERMS_VERSION = "2026-12-28";

const DAY = 86_400_000;
export const KEEP = {
  photosDays: 90,
  abandonedDays: 30, // card window opened, never paid
  unpaidDays: 365,
  paidDays: 1827, // five years, E-Commerce Act
};
const MAX_PHOTOS = 10;
const MAX_PHOTO_BYTES = 1_500_000; // D1 rows hold up to 2 MB
// All photos of one order together; the page shrinks them to fit.
const MAX_REQUEST_BYTES = 4_550_000;
const SEND_LIMIT = { minutes: 60, max: 8 };
const DAILY_LIMIT = 200; // all visitors together, protects the storage

/* Order states
   awaiting   card window opened, not paid
   approving  approval request in flight
   check      the card result is unknown: look it up in the NICEPAY admin
   new        bank transfer requested
   paid · done · cancelled */
const OPEN = ["new", "paid", "check", "approving"];

// Tables made before these columns existed get each of them once.
const ADDED_COLUMNS = {
  size: "TEXT NOT NULL DEFAULT ''",
  approved_at: "TEXT", // the customer approved the draft
  refund_note: "TEXT NOT NULL DEFAULT ''", // how the latest recorded refund was worked out (JSON)
};
async function addColumns(db) {
  for (const [name, type] of Object.entries(ADDED_COLUMNS)) {
    const has = () => db.prepare("SELECT 1 AS n FROM pragma_table_info('orders') WHERE name = ?").bind(name).first();
    if (await has()) continue;
    try {
      await db.prepare(`ALTER TABLE orders ADD COLUMN ${name} ${type}`).run();
    } catch (error) {
      if (!(await has())) throw error; // another request may have added it first
    }
  }
}

const schemaReady = new WeakMap();
function ensureSchema(db) {
  if (!schemaReady.has(db)) {
    const ready = db
      .batch([
        db.prepare(`CREATE TABLE IF NOT EXISTS orders (
          number TEXT PRIMARY KEY,
          request_id TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          plan TEXT NOT NULL,
          amount INTEGER NOT NULL,
          method TEXT NOT NULL,
          mode TEXT NOT NULL DEFAULT 'live',
          status TEXT NOT NULL,
          name TEXT NOT NULL,
          phone TEXT NOT NULL,
          email TEXT NOT NULL,
          product TEXT NOT NULL,
          points TEXT NOT NULL DEFAULT '',
          size TEXT NOT NULL DEFAULT '',
          terms TEXT NOT NULL,
          tid TEXT NOT NULL DEFAULT '',
          paid_at TEXT,
          refunded INTEGER NOT NULL DEFAULT 0,
          approved_at TEXT,
          refund_note TEXT NOT NULL DEFAULT '',
          client_key TEXT NOT NULL DEFAULT ''
        )`),
        db.prepare("CREATE INDEX IF NOT EXISTS orders_created ON orders (created_at)"),
        db.prepare(`CREATE TABLE IF NOT EXISTS order_photos (
          number TEXT NOT NULL,
          position INTEGER NOT NULL,
          created_at TEXT NOT NULL,
          data BLOB NOT NULL,
          PRIMARY KEY (number, position)
        )`),
      ])
      .then(() => addColumns(db))
      .catch((error) => {
        schemaReady.delete(db);
        throw error;
      });
    schemaReady.set(db, ready);
  }
  return schemaReady.get(db);
}

// Retention promised in /privacy, run whenever orders are written or listed.
async function tidy(db, now) {
  const ago = (days) => new Date(now - days * DAY).toISOString();
  await db.batch([
    db.prepare("DELETE FROM order_photos WHERE created_at < ?").bind(ago(KEEP.photosDays)),
    db
      .prepare("DELETE FROM orders WHERE paid_at IS NULL AND status = 'awaiting' AND created_at < ?")
      .bind(ago(KEEP.abandonedDays)),
    db
      .prepare("DELETE FROM orders WHERE paid_at IS NULL AND created_at < ?")
      .bind(ago(KEEP.unpaidDays)),
    db.prepare("DELETE FROM orders WHERE created_at < ?").bind(ago(KEEP.paidDays)),
    db.prepare("DELETE FROM order_photos WHERE number NOT IN (SELECT number FROM orders)"),
    db
      .prepare("UPDATE orders SET client_key = '' WHERE client_key <> '' AND created_at < ?")
      .bind(minutesAgo(now, 24 * 60)),
  ]);
}

export function cardSettings(env) {
  const mode = env.NICEPAY_MODE;
  const clientId = env.NICEPAY_CLIENT_ID?.trim();
  const secret = env.NICEPAY_SECRET_KEY?.trim();
  if ((mode !== "test" && mode !== "live") || !clientId || !secret) return null;
  return {
    mode,
    clientId,
    secret,
    api: mode === "live" ? "https://api.nicepay.co.kr" : "https://sandbox-api.nicepay.co.kr",
  };
}

// S261228-7KQ2MD: the date in Korea and six characters without look-alikes.
function orderNumber(now) {
  const day = new Date(now + 9 * 3_600_000).toISOString().slice(2, 10).replace(/-/g, "");
  const letters = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const random = [...crypto.getRandomValues(new Uint8Array(6))].map((b) => letters[b % 32]).join("");
  return `S${day}-${random}`;
}

export function validateOrder(form) {
  const text = (name, max) => clean(form.get(name), max);
  const order = {
    requestId: text("requestId", 36),
    plan: text("plan", 20),
    method: text("method", 20),
    name: text("name", 100),
    phone: text("phone", 30),
    email: text("email", 200),
    product: text("product", 100),
    points: text("points", 1000),
  };
  const errors = [];
  if (!/^[0-9a-f-]{36}$/.test(order.requestId)) errors.push("requestId");
  if (!Object.hasOwn(PLANS, order.plan)) errors.push("plan");
  order.launch = form.get("launch") === "yes";
  if (order.launch && !launchPlan(order.plan)) errors.push("launch");
  // Saved as the words the owner reads; "other" comes with the customer's own.
  order.size = "";
  if (Object.hasOwn(PLANS, order.plan) && sized(order.plan)) {
    const size = text("size", 20);
    const note = text("sizeNote", 100);
    const other = size.endsWith("-other");
    if (!Object.hasOwn(SIZES, size) || !size.startsWith(`${PLANS[order.plan].format}-`)) errors.push("size");
    else if (other && (!note || note.length > 100)) errors.push("sizeNote");
    else order.size = SIZES[size] + (other ? `: ${note}` : "");
  }
  if (order.method !== "transfer" && order.method !== "card") errors.push("method");
  if (!order.name || order.name.length > 100) errors.push("name");
  if (!/^(01\d{8,9}|821\d{8,9})$/.test(order.phone.replace(/\D/g, ""))) errors.push("phone");
  if (order.email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email)) errors.push("email");
  if (!order.product || order.product.length > 100) errors.push("product");
  if (order.points.length > 1000) errors.push("points");
  if (form.get("agree") !== "yes") errors.push("agree");
  if (form.get("rights") !== "yes") errors.push("rights");
  return { order, errors };
}

// The page sends JPEGs only; check the bytes, not the claimed type.
async function readPhotos(form) {
  const files = form.getAll("photos");
  if (files.length > MAX_PHOTOS) return null;
  const photos = [];
  for (const file of files) {
    if (typeof file === "string" || !file.size || file.size > MAX_PHOTO_BYTES) return null;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
    photos.push(bytes);
  }
  return photos;
}

// Where to transfer (contact.json), shown once an order is saved. While it is
// empty the page says the account follows by text message.
const bank = Object.values(contact.bank).every(Boolean) ? contact.bank : null;

const receipt = (row, card, origin) => ({
  number: row.number,
  method: row.method,
  ...(bank && row.method === "transfer" ? { bank, amount: row.amount } : {}),
  ...(card && row.method === "card" && row.status === "awaiting"
    ? {
        payment: {
          clientId: card.clientId,
          method: "card",
          orderId: row.number,
          amount: row.amount,
          goodsName: PLANS[row.plan].name,
          buyerName: row.name.slice(0, 10),
          buyerTel: row.phone.replace(/\D/g, ""),
          buyerEmail: row.email.length <= 60 ? row.email : "",
          returnUrl: `${origin}/api/payments/nicepay/return`,
        },
      }
    : {}),
});

async function createOrder(request, env, now, later) {
  if (!fromThisSite(request)) return json({ error: "forbidden" }, 403);
  if (!(request.headers.get("content-type") || "").includes("multipart/form-data"))
    return json({ error: "invalid" }, 400);
  if (Number(request.headers.get("content-length") || 0) > MAX_REQUEST_BYTES)
    return json({ error: "too_large" }, 413);
  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const { order, errors } = validateOrder(form);
  const photos = await readPhotos(form);
  if (!photos) errors.push("photos");
  if (errors.length) return json({ error: "invalid", fields: errors }, 400);
  const card = cardSettings(env);
  if (order.method === "card" && !card) return json({ error: "card_unavailable" }, 409);

  const db = env.DB;
  const origin = new URL(request.url).origin;
  await ensureSchema(db);
  await tidy(db, now);
  // The same request sent twice (a lost reply, a double tap) is one order.
  const existing = await db
    .prepare("SELECT * FROM orders WHERE request_id = ?")
    .bind(order.requestId)
    .first();
  if (existing) return json(receipt(existing, card, origin));

  const key = await clientKey(request, now);
  const count = async (sql, ...values) => (await db.prepare(sql).bind(...values).first())?.n ?? 0;
  if (
    (await count(
      "SELECT COUNT(*) AS n FROM orders WHERE client_key = ? AND created_at >= ?",
      key,
      minutesAgo(now, SEND_LIMIT.minutes),
    )) >= SEND_LIMIT.max ||
    (await count("SELECT COUNT(*) AS n FROM orders WHERE created_at >= ?", minutesAgo(now, 24 * 60))) >=
      DAILY_LIMIT
  )
    return json({ error: "too_many" }, 429);

  // Paying again after closing the card window replaces the first attempt, so
  // a window left open somewhere can no longer charge the customer.
  const replaces = clean(form.get("replaces"), 36);
  if (replaces) {
    await db.prepare("DELETE FROM orders WHERE request_id = ? AND status = 'awaiting'").bind(replaces).run();
    const settled = await db
      .prepare("SELECT status FROM orders WHERE request_id = ? AND method = 'card'")
      .bind(replaces)
      .first();
    if (settled && settled.status !== "cancelled") return json({ error: "in_payment" }, 409);
  }

  if (order.launch && (await launchLeft(db)) <= 0) return json({ error: "launch_full" }, 409);

  const at = new Date(now).toISOString();
  const row = {
    number: orderNumber(now),
    ...order,
    amount: order.launch ? launchAmount(order.plan) : PLANS[order.plan].amount,
    status: order.method === "card" ? "awaiting" : "new",
  };
  await db.batch([
    db
      .prepare(
        `INSERT INTO orders (number, request_id, created_at, updated_at, plan, amount, method, mode,
           status, name, phone, email, product, points, size, terms, client_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        row.number, row.requestId, at, at, row.plan, row.amount, row.method,
        row.method === "card" ? card.mode : "live",
        row.status, row.name, row.phone, row.email, row.product, row.points, row.size, TERMS_VERSION, key,
      ),
    ...photos.map((bytes, index) =>
      db
        .prepare("INSERT INTO order_photos (number, position, created_at, data) VALUES (?, ?, ?, ?)")
        .bind(row.number, index + 1, at, bytes.buffer),
    ),
  ]);
  // A card order is announced once it is paid.
  if (row.method === "transfer") later(alertOwner(env, now));
  return json(receipt(row, card, origin), 201);
}

// Moves an order only from the states given, so repeated or late messages
// about the same payment cannot change it twice.
async function move(db, number, from, to, now, extra = {}) {
  const columns = Object.keys(extra);
  const result = await db
    .prepare(
      `UPDATE orders SET status = ?, updated_at = ?${columns.map((c) => `, ${c} = ?`).join("")}
       WHERE number = ? AND status IN (${from.map(() => "?").join(", ")})`,
    )
    .bind(to, new Date(now).toISOString(), ...Object.values(extra), number, ...from)
    .run();
  return Boolean(result.meta?.changes);
}

async function nicepay(card, path, body) {
  const response = await fetch(card.api + path, {
    method: "POST",
    headers: {
      "content-type": "application/json;charset=utf-8",
      authorization: `Basic ${btoa(`${card.clientId}:${card.secret}`)}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  return await response.json();
}

// The customer's browser comes back here from the card window. Nothing is
// charged until the approval call below succeeds.
async function cardReturn(request, env, now, later) {
  const origin = new URL(request.url).origin;
  const back = (result, number = "") =>
    new Response(null, {
      status: 303,
      headers: {
        location: `${origin}/order/?result=${result}${number ? `&number=${encodeURIComponent(number)}` : ""}`,
        "cache-control": "no-store",
      },
    });
  const card = cardSettings(env);
  let form;
  try {
    form = await request.formData();
  } catch {
    return back("failed");
  }
  if (!card) return back("failed");
  const value = (name) => clean(form.get(name), 500);
  if (value("authResultCode") !== "0000") return back("failed");

  const db = env.DB;
  await ensureSchema(db);
  const order = await db
    .prepare("SELECT * FROM orders WHERE number = ? AND method = 'card'")
    .bind(value("orderId"))
    .first();
  const tid = value("tid");
  const signature = await sha256(value("authToken") + card.clientId + value("amount") + card.secret);
  if (
    !order ||
    order.mode !== card.mode ||
    !/^[\w-]{1,30}$/.test(tid) ||
    value("clientId") !== card.clientId ||
    value("amount") !== String(order.amount) ||
    !sameText(value("signature"), signature)
  )
    return back("failed");
  if (order.status === "paid" || order.status === "done") return back("paid", order.number);
  // A reload of this step must not approve twice.
  if (!(await move(db, order.number, ["awaiting"], "approving", now, { tid })))
    return back(order.status === "cancelled" ? "failed" : "check", order.number);

  let answer;
  try {
    answer = await nicepay(card, `/v1/payments/${tid}`, { amount: order.amount });
    if (typeof answer?.resultCode !== "string") throw new Error("unexpected approval answer");
  } catch (error) {
    // No clear answer: ask NICEPAY to undo it, as its manual requires.
    console.error("nicepay approval unclear", order.number, String(error));
    const undone = await nicepay(card, "/v1/payments/netcancel", { orderId: order.number }).catch(() => null);
    if (undone?.resultCode === "0000") {
      await move(db, order.number, ["approving"], "cancelled", now);
      return back("failed");
    }
    await move(db, order.number, ["approving"], "check", now);
    later(alertOwner(env, now));
    return back("check", order.number);
  }
  if (answer.resultCode !== "0000") {
    console.error("nicepay approval refused", order.number, answer.resultCode);
    await move(db, order.number, ["approving"], "awaiting", now);
    return back("failed");
  }
  if (answer.status !== "paid" || Number(answer.amount) !== order.amount || answer.orderId !== order.number) {
    console.error("nicepay approval mismatch", order.number, answer.status);
    await move(db, order.number, ["approving"], "check", now);
    later(alertOwner(env, now));
    return back("check", order.number);
  }
  await move(db, order.number, ["approving"], "paid", now, { paid_at: new Date(now).toISOString() });
  later(alertOwner(env, now));
  return back("paid", order.number);
}

// NICEPAY reports payments and refunds here and expects the text "OK".
// Unsigned or unknown messages (its registration test) are ignored.
async function cardWebhook(request, env, now) {
  const ok = () => new Response("OK", { headers: { "content-type": "text/html;charset=utf-8" } });
  const card = cardSettings(env);
  if (!card) return ok();
  let event;
  try {
    event = JSON.parse(await request.text());
  } catch {
    return ok();
  }
  const { tid, amount, ediDate, signature, status, orderId, balanceAmt } = event ?? {};
  if (typeof signature !== "string" || typeof orderId !== "string") return ok();
  if (!sameText(signature, await sha256(`${tid}${amount}${ediDate}${card.secret}`))) return ok();
  const db = env.DB;
  await ensureSchema(db);
  const order = await db
    .prepare("SELECT * FROM orders WHERE number = ? AND method = 'card'")
    .bind(orderId)
    .first();
  // The signature does not cover the order number, so the payment key must be
  // the one this order was approved with.
  if (!order || order.mode !== card.mode || !order.tid || order.tid !== tid) return ok();
  const at = new Date(now).toISOString();
  if (status === "paid" && Number(amount) === order.amount)
    await move(db, orderId, ["awaiting", "approving", "check"], "paid", now, { paid_at: at });
  if (status === "cancelled")
    await move(db, orderId, ["awaiting", "approving", "check", "paid", "done"], "cancelled", now, {
      refunded: order.paid_at ? order.amount : 0,
    });
  const balance = Number(balanceAmt ?? NaN);
  if (status === "partialCancelled" && Number.isInteger(balance) && balance >= 0)
    await db
      // Messages can arrive late or twice; the refunded total only ever grows.
      .prepare("UPDATE orders SET refunded = MAX(refunded, ?), updated_at = ? WHERE number = ?")
      .bind(Math.max(0, order.amount - balance), at, orderId)
      .run();
  return ok();
}

export async function handleOrders(request, env, path, now, later) {
  if (path === "/api/orders/options") {
    if (request.method !== "GET") return json({ error: "method" }, 405, { allow: "GET" });
    let left = 0;
    try {
      await ensureSchema(env.DB);
      left = await launchLeft(env.DB);
    } catch (error) {
      console.error("launch count failed", String(error));
    }
    return json({ card: cardSettings(env)?.mode ?? "off", kakao: contact.kakaoChatUrl, bank: Boolean(bank), launchLeft: left });
  }
  const routes = {
    "/api/orders": createOrder,
    "/api/payments/nicepay/return": cardReturn,
    "/api/payments/nicepay/webhook": cardWebhook,
  };
  if (!Object.hasOwn(routes, path)) return json({ error: "not_found" }, 404);
  if (request.method !== "POST") return json({ error: "method" }, 405, { allow: "POST" });
  return await routes[path](request, env, now, later);
}

// ---- Owner's side (the caller has already checked the admin session) ----

async function listOrders(url, env, now) {
  const db = env.DB;
  await tidy(db, now);
  const filters = {
    open: `WHERE status IN (${OPEN.map((s) => `'${s}'`).join(", ")})`,
    done: "WHERE status IN ('done', 'cancelled')",
    all: "",
  };
  const filter = filters[url.searchParams.get("status")] ?? filters.open;
  const rows = await db
    .prepare(
      `SELECT number, created_at, plan, amount, method, mode, status, name, phone, email, product, points, size,
         tid, paid_at, refunded, approved_at, refund_note,
         (SELECT COUNT(*) FROM order_photos p WHERE p.number = orders.number) AS photos
       FROM orders ${filter} ORDER BY created_at DESC LIMIT 300`,
    )
    .all();
  const open = await db.prepare(`SELECT COUNT(*) AS n FROM orders ${filters.open}`).first();
  return json({
    orders: (rows.results || []).map((row) => ({
      ...row,
      planName: planName(row),
      units: PLANS[row.plan]?.units ?? 1,
      format: PLANS[row.plan]?.format ?? "",
    })),
    open: open?.n ?? 0,
  });
}

// What the owner may record by hand. Card payments and refunds come from
// NICEPAY, so for those only "delivered" and the unclear cases are manual.
const APPROVAL_MINUTES = 2; // longer than the approval and undo calls can take
const MANUAL = {
  transfer: { paid: ["new"], done: ["paid"], cancelled: ["new"] },
  card: { paid: ["check", "approving"], done: ["paid"], cancelled: ["check", "approving"] },
};
async function updateOrder(request, env, number, now) {
  let input;
  try {
    input = await request.json();
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const db = env.DB;
  const order = await db.prepare("SELECT method, status, updated_at FROM orders WHERE number = ?").bind(number).first();
  if (!order) return json({ error: "not_found" }, 404);
  const allowed = MANUAL[order.method];
  if (!Object.hasOwn(allowed, input?.status ?? "")) return json({ error: "invalid" }, 400);
  if (order.status === "approving" && order.updated_at > minutesAgo(now, APPROVAL_MINUTES))
    return json({ error: "conflict" }, 409);
  const extra = input.status === "paid" ? { paid_at: new Date(now).toISOString() } : {};
  return (await move(db, number, allowed[input.status], input.status, now, extra))
    ? json({ ok: true })
    : json({ error: "conflict" }, 409);
}

// The customer approved the draft. Pressed by mistake, it can be taken back
// while the order is still being made.
async function recordApproval(db, number, approved, now) {
  const at = new Date(now).toISOString();
  const result = await db
    .prepare(
      `UPDATE orders SET approved_at = ?, updated_at = ?
       WHERE number = ? AND status = 'paid' AND approved_at IS ${approved ? "" : "NOT "}NULL`,
    )
    .bind(approved ? at : null, at, number)
    .run();
  return result.meta?.changes ? json({ ok: true }) : json({ error: "conflict" }, 409);
}

// GET works the refund out; POST records a bank transfer the owner has sent.
// The owner sends back what they saw, so an order that changed in between, or a
// second press, records nothing. No money moves here: card refunds are made in
// the NICEPAY admin and its webhook records them, so for those POST only keeps
// how the amount was worked out.
async function refundOrder(request, url, db, number, now) {
  const order = await db.prepare("SELECT * FROM orders WHERE number = ?").bind(number).first();
  if (!order) return json({ error: "not_found" }, 404);
  if (!["paid", "done"].includes(order.status)) return json({ error: "conflict" }, 409);
  if (request.method === "GET") {
    const count = url.searchParams.get("count") ?? "";
    const quote = /^\d{1,2}$/.test(count) ? refundQuote(order, url.searchParams.get("reason"), Number(count)) : null;
    return quote ? json(quote) : json({ error: "invalid" }, 400);
  }
  let input;
  try {
    input = await request.json();
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const quote = refundQuote(order, input?.reason, input?.count);
  if (!quote) return json({ error: "invalid" }, 400);
  if (!quote.due || quote.due !== input.due || quote.refunded !== input.refunded || quote.approved !== input.approved)
    return json({ error: "conflict" }, 409);
  const sent = order.method === "transfer";
  const at = new Date(now).toISOString();
  const result = await db
    .prepare(
      `UPDATE orders SET refunded = ?, refund_note = ?, status = ?, updated_at = ?
       WHERE number = ? AND status = ? AND refunded = ? AND approved_at IS ?`,
    )
    .bind(
      sent ? quote.total : order.refunded, JSON.stringify({ ...quote, at }),
      sent && quote.total === order.amount ? "cancelled" : order.status, at,
      number, order.status, order.refunded, order.approved_at,
    )
    .run();
  return result.meta?.changes ? json({ ok: true, ...quote }) : json({ error: "conflict" }, 409);
}

export async function handleAdminOrders(request, env, path, now) {
  await ensureSchema(env.DB);
  if (path === "/api/admin/orders" && request.method === "GET")
    return await listOrders(new URL(request.url), env, now);
  const photo = path.match(/^\/api\/admin\/orders\/([\w-]+)\/photos\/(\d{1,2})$/);
  if (photo && request.method === "GET") {
    const row = await env.DB
      .prepare("SELECT data FROM order_photos WHERE number = ? AND position = ?")
      .bind(photo[1], Number(photo[2]))
      .first();
    if (!row) return json({ error: "not_found" }, 404);
    // D1 returns a BLOB as an array of numbers.
    return new Response(new Uint8Array(row.data), {
      headers: {
        "content-type": "image/jpeg",
        "content-disposition": `inline; filename="${photo[1]}-${photo[2]}.jpg"`,
        "x-content-type-options": "nosniff",
        "cache-control": "no-store",
      },
    });
  }
  const step = path.match(/^\/api\/admin\/orders\/([\w-]+)\/(approval|refund)$/);
  if (step) {
    const [, number, kind] = step;
    if (request.method !== "GET" && !fromThisSite(request)) return json({ error: "forbidden" }, 403);
    if (kind === "approval" && (request.method === "POST" || request.method === "DELETE"))
      return await recordApproval(env.DB, number, request.method === "POST", now);
    if (kind === "refund" && (request.method === "GET" || request.method === "POST"))
      return await refundOrder(request, new URL(request.url), env.DB, number, now);
  }
  const item = path.match(/^\/api\/admin\/orders\/([\w-]+)$/);
  if (item && request.method === "PATCH") {
    if (!fromThisSite(request)) return json({ error: "forbidden" }, 403);
    return await updateOrder(request, env, item[1], now);
  }
  return json({ error: "not_found" }, 404);
}
