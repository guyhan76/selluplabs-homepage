// Homepage inquiries: the contact form saves here, and the owner reads and
// handles them at /admin. Storage is a Cloudflare D1 database bound as DB
// (created automatically on deploy). The admin password is a Worker secret,
// ADMIN_PASSWORD, set in the Cloudflare dashboard; nothing secret lives in
// this repository.
//
// Privacy: inquiries are deleted automatically RETENTION_DAYS after they
// arrive (stated in /privacy). The only network detail kept is a one-way,
// daily-salted hash of the sender's IP, used for rate limiting and cleared
// after a day.

export const RETENTION_DAYS = 365;
const SEND_LIMIT = { minutes: 60, max: 5 };
const LOGIN_LIMIT = { minutes: 15, max: 10 };
const SESSION_HOURS = 12;
const COOKIE = "sl_admin";
const TYPES = new Set(["service", "detail", "shortform", "partnership", "media", "website", "other"]);
const MAX_BODY = 12_000;

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
      ...headers,
    },
  });

const encoder = new TextEncoder();
const hex = (buffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (text) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
const hmac = async (secret, text) => {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(text)));
};
// Compares two strings without leaking where they differ.
const sameText = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

const minutesAgo = (now, minutes) => new Date(now - minutes * 60_000).toISOString();

async function clientKey(request, now) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const day = new Date(now).toISOString().slice(0, 10);
  return (await sha256(`${day}|${ip}`)).slice(0, 32);
}

const schemaReady = new WeakMap();
function ensureSchema(db) {
  if (!schemaReady.has(db)) {
    const ready = db
      .batch([
        db.prepare(`CREATE TABLE IF NOT EXISTS inquiries (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          created_at TEXT NOT NULL,
          type TEXT NOT NULL,
          name TEXT NOT NULL,
          phone TEXT NOT NULL DEFAULT '',
          email TEXT NOT NULL DEFAULT '',
          message TEXT NOT NULL,
          language TEXT NOT NULL DEFAULT 'ko',
          status TEXT NOT NULL DEFAULT 'new',
          handled_at TEXT,
          client_key TEXT NOT NULL DEFAULT ''
        )`),
        db.prepare(
          "CREATE INDEX IF NOT EXISTS inquiries_created ON inquiries (created_at)",
        ),
        db.prepare(
          "CREATE INDEX IF NOT EXISTS inquiries_client ON inquiries (client_key, created_at)",
        ),
        db.prepare(`CREATE TABLE IF NOT EXISTS admin_attempts (
          client_key TEXT NOT NULL,
          at TEXT NOT NULL
        )`),
      ])
      .catch((error) => {
        schemaReady.delete(db);
        throw error;
      });
    schemaReady.set(db, ready);
  }
  return schemaReady.get(db);
}

// Retention and data minimisation, run whenever inquiries are written or read.
async function tidy(db, now) {
  const yearAgo = new Date(now - RETENTION_DAYS * 86_400_000).toISOString();
  await db.batch([
    db.prepare("DELETE FROM inquiries WHERE created_at < ?").bind(yearAgo),
    db
      .prepare("UPDATE inquiries SET client_key = '' WHERE client_key <> '' AND created_at < ?")
      .bind(minutesAgo(now, 24 * 60)),
    db.prepare("DELETE FROM admin_attempts WHERE at < ?").bind(minutesAgo(now, 24 * 60)),
  ]);
}

// Browsers always send Origin on POST/PATCH/DELETE; reject other sites.
function fromThisSite(request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

async function readJson(request) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

const clean = (value, max) =>
  typeof value === "string" ? value.replace(/\u0000/g, "").trim().slice(0, max + 1) : "";

export function validateInquiry(input) {
  const inquiry = {
    name: clean(input.name, 100),
    phone: clean(input.phone, 30),
    email: clean(input.email, 200),
    type: clean(input.type, 20),
    message: clean(input.message, 2000),
    language: input.language === "en" ? "en" : "ko",
  };
  const errors = [];
  if (!inquiry.name || inquiry.name.length > 100) errors.push("name");
  if (inquiry.phone && !/^[0-9+()\-.\s]{8,30}$/.test(inquiry.phone)) errors.push("phone");
  if (
    inquiry.email &&
    (inquiry.email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email))
  )
    errors.push("email");
  if (!inquiry.phone && !inquiry.email) errors.push("contact");
  if (!TYPES.has(inquiry.type)) errors.push("type");
  if (inquiry.message.length < 5 || inquiry.message.length > 2000) errors.push("message");
  return { inquiry, errors };
}

async function createInquiry(request, env, now) {
  if (!fromThisSite(request)) return json({ error: "forbidden" }, 403);
  const input = await readJson(request);
  if (!input) return json({ error: "invalid" }, 400);
  // A field people never see; bots that fill it get a quiet success.
  if (clean(input.website, 200)) return json({ ok: true }, 201);
  const { inquiry, errors } = validateInquiry(input);
  if (errors.length) return json({ error: "invalid", fields: errors }, 400);

  const db = env.DB;
  await ensureSchema(db);
  await tidy(db, now);
  const key = await clientKey(request, now);
  const recent = await db
    .prepare("SELECT COUNT(*) AS n FROM inquiries WHERE client_key = ? AND created_at >= ?")
    .bind(key, minutesAgo(now, SEND_LIMIT.minutes))
    .first();
  if ((recent?.n ?? 0) >= SEND_LIMIT.max) return json({ error: "too_many" }, 429);

  await db
    .prepare(
      `INSERT INTO inquiries (created_at, type, name, phone, email, message, language, client_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      new Date(now).toISOString(),
      inquiry.type,
      inquiry.name,
      inquiry.phone,
      inquiry.email,
      inquiry.message,
      inquiry.language,
      key,
    )
    .run();
  return json({ ok: true }, 201);
}

// Admin session: an expiry time signed with the admin password, so changing
// the password signs everyone out.
async function sessionValid(request, env, now) {
  const cookie = request.headers.get("cookie") || "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!match) return false;
  const [expires, signature] = decodeURIComponent(match[1]).split(".");
  if (!expires || !signature || Number(expires) < now) return false;
  return sameText(signature, await hmac(env.ADMIN_PASSWORD, `admin:${expires}`));
}

const sessionCookie = (value, maxAge) =>
  `${COOKIE}=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

async function login(request, env, now) {
  if (!fromThisSite(request)) return json({ error: "forbidden" }, 403);
  const db = env.DB;
  await ensureSchema(db);
  const key = await clientKey(request, now);
  const attempts = await db
    .prepare("SELECT COUNT(*) AS n FROM admin_attempts WHERE client_key = ? AND at >= ?")
    .bind(key, minutesAgo(now, LOGIN_LIMIT.minutes))
    .first();
  if ((attempts?.n ?? 0) >= LOGIN_LIMIT.max) return json({ error: "too_many" }, 429);
  const input = await readJson(request);
  const password = typeof input?.password === "string" ? input.password : "";
  const ok = sameText(
    await sha256(`pw|${password}`),
    await sha256(`pw|${env.ADMIN_PASSWORD}`),
  );
  if (!ok) {
    await db
      .prepare("INSERT INTO admin_attempts (client_key, at) VALUES (?, ?)")
      .bind(key, new Date(now).toISOString())
      .run();
    return json({ error: "wrong_password" }, 401);
  }
  const expires = String(now + SESSION_HOURS * 3_600_000);
  const token = `${expires}.${await hmac(env.ADMIN_PASSWORD, `admin:${expires}`)}`;
  return json({ ok: true }, 200, {
    "set-cookie": sessionCookie(encodeURIComponent(token), SESSION_HOURS * 3600),
  });
}

async function listInquiries(url, env, now) {
  const db = env.DB;
  await ensureSchema(db);
  await tidy(db, now);
  const status = url.searchParams.get("status");
  const filter = status === "new" || status === "done" ? status : null;
  const rows = await db
    .prepare(
      `SELECT id, created_at, type, name, phone, email, message, language, status, handled_at
       FROM inquiries ${filter ? "WHERE status = ?" : ""}
       ORDER BY created_at DESC, id DESC LIMIT 500`,
    )
    .bind(...(filter ? [filter] : []))
    .all();
  const counts = await db
    .prepare("SELECT status, COUNT(*) AS n FROM inquiries GROUP BY status")
    .all();
  const count = Object.fromEntries((counts.results || []).map((r) => [r.status, r.n]));
  return json({
    inquiries: rows.results || [],
    counts: { new: count.new || 0, done: count.done || 0 },
    retentionDays: RETENTION_DAYS,
  });
}

async function updateInquiry(request, env, id, now) {
  const input = await readJson(request);
  const status = input?.status;
  if (status !== "new" && status !== "done") return json({ error: "invalid" }, 400);
  const result = await env.DB
    .prepare("UPDATE inquiries SET status = ?, handled_at = ? WHERE id = ?")
    .bind(status, status === "done" ? new Date(now).toISOString() : null, id)
    .run();
  return result.meta?.changes ? json({ ok: true }) : json({ error: "not_found" }, 404);
}

async function deleteInquiry(env, id) {
  const result = await env.DB.prepare("DELETE FROM inquiries WHERE id = ?").bind(id).run();
  return result.meta?.changes ? json({ ok: true }) : json({ error: "not_found" }, 404);
}

export async function handleApi(request, env, now = Date.now()) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  try {
    if (!env.DB) return json({ error: "storage_unavailable" }, 503);

    if (path === "/api/inquiries") {
      if (request.method !== "POST") return json({ error: "method" }, 405, { allow: "POST" });
      return await createInquiry(request, env, now);
    }

    if (path.startsWith("/api/admin")) {
      if (!env.ADMIN_PASSWORD) return json({ error: "not_configured" }, 503);
      if (path === "/api/admin/session") {
        if (request.method === "POST") return await login(request, env, now);
        if (request.method === "DELETE")
          return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
        if (request.method === "GET")
          return json({ signedIn: await sessionValid(request, env, now) });
        return json({ error: "method" }, 405);
      }
      if (!(await sessionValid(request, env, now))) return json({ error: "signed_out" }, 401);
      if (path === "/api/admin/inquiries" && request.method === "GET")
        return await listInquiries(url, env, now);
      const item = path.match(/^\/api\/admin\/inquiries\/(\d+)$/);
      if (item) {
        if (!fromThisSite(request)) return json({ error: "forbidden" }, 403);
        await ensureSchema(env.DB);
        const id = Number(item[1]);
        if (request.method === "PATCH") return await updateInquiry(request, env, id, now);
        if (request.method === "DELETE") return await deleteInquiry(env, id);
        return json({ error: "method" }, 405);
      }
    }
    return json({ error: "not_found" }, 404);
  } catch (error) {
    console.error("inquiry api error", error);
    return json({ error: "server" }, 500);
  }
}
