// Alerts about new orders and inquiries on the owner's own phone or computer, through the browser's
// standard Web Push. No account or paid service is needed. The alert carries no
// content at all: public/admin/sw.js shows a fixed sentence, so no customer
// detail ever leaves this site. The signing key is made here on first use and
// stays in the database.

import { fromThisSite, json } from "./shared.js";

// Only the browser makers' own push servers may be called.
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)$/;
const MAX_DEVICES = 10;
const EC = { name: "ECDSA", namedCurve: "P-256" };

const base64url = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const encode = (value) => base64url(new TextEncoder().encode(JSON.stringify(value)));

const schemaReady = new WeakMap();
function ensureSchema(db) {
  if (!schemaReady.has(db)) {
    const ready = db
      .batch([
        db.prepare("CREATE TABLE IF NOT EXISTS alert_devices (endpoint TEXT PRIMARY KEY, created_at TEXT NOT NULL)"),
        db.prepare(
          "CREATE TABLE IF NOT EXISTS alert_key (id INTEGER PRIMARY KEY CHECK (id = 1), public TEXT NOT NULL, private TEXT NOT NULL)",
        ),
      ])
      .catch((error) => {
        schemaReady.delete(db);
        throw error;
      });
    schemaReady.set(db, ready);
  }
  return schemaReady.get(db);
}

async function signingKey(db) {
  const saved = () => db.prepare("SELECT public, private FROM alert_key WHERE id = 1").first();
  const found = await saved();
  if (found) return found;
  const pair = await crypto.subtle.generateKey(EC, true, ["sign", "verify"]);
  const [raw, jwk] = await Promise.all([
    crypto.subtle.exportKey("raw", pair.publicKey),
    crypto.subtle.exportKey("jwk", pair.privateKey),
  ]);
  // If two requests get here together, the first key is kept.
  await db
    .prepare("INSERT OR IGNORE INTO alert_key (id, public, private) VALUES (1, ?, ?)")
    .bind(base64url(raw), JSON.stringify(jwk))
    .run();
  return await saved();
}

async function push(db, endpoint, key, now) {
  const token = `${encode({ typ: "JWT", alg: "ES256" })}.${encode({
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + 12 * 3600,
    sub: "https://www.selluplabs.com",
  })}`;
  const signer = await crypto.subtle.importKey("jwk", JSON.parse(key.private), EC, false, ["sign"]);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    signer,
    new TextEncoder().encode(token),
  );
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      authorization: `vapid t=${token}.${base64url(signature)}, k=${key.public}`,
      ttl: "86400",
      urgency: "high",
    },
    signal: AbortSignal.timeout(10_000),
  });
  // The device turned alerts off or no longer exists.
  if (response.status === 404 || response.status === 410)
    await db.prepare("DELETE FROM alert_devices WHERE endpoint = ?").bind(endpoint).run();
  else if (!response.ok) console.error("alert refused", new URL(endpoint).host, response.status);
  return response.status;
}

// Never throws: an order must not fail because an alert did.
export async function alertOwner(env, now) {
  try {
    await ensureSchema(env.DB);
    const { results = [] } = await env.DB.prepare("SELECT endpoint FROM alert_devices").all();
    if (!results.length) return;
    const key = await signingKey(env.DB);
    await Promise.allSettled(results.map(({ endpoint }) => push(env.DB, endpoint, key, now)));
  } catch (error) {
    console.error("alert failed", String(error));
  }
}

// GET the public key, POST to add this device (and send it a test alert, unless
// `quiet`), DELETE to remove it. A failed test says why: `status` is the push
// server's answer, 0 when it could not be reached, and `kept` is false when that
// answer made this site forget the device. The caller has already checked the admin session.
export async function handleAlerts(request, env, now) {
  const db = env.DB;
  await ensureSchema(db);
  if (request.method === "GET") return json({ publicKey: (await signingKey(db)).public });
  if (request.method !== "POST" && request.method !== "DELETE") return json({ error: "method" }, 405);
  if (!fromThisSite(request)) return json({ error: "forbidden" }, 403);
  let endpoint;
  let quiet;
  try {
    const body = await request.json();
    endpoint = new URL(body.endpoint);
    quiet = body.quiet === true;
  } catch {
    return json({ error: "invalid" }, 400);
  }
  if (endpoint.protocol !== "https:" || endpoint.port || !PUSH_HOSTS.test(endpoint.hostname) || endpoint.href.length > 1000)
    return json({ error: "invalid" }, 400);
  if (request.method === "DELETE") {
    await db.prepare("DELETE FROM alert_devices WHERE endpoint = ?").bind(endpoint.href).run();
    return json({ ok: true });
  }
  await db.batch([
    db
      .prepare("INSERT OR IGNORE INTO alert_devices (endpoint, created_at) VALUES (?, ?)")
      .bind(endpoint.href, new Date(now).toISOString()),
    db
      .prepare(
        "DELETE FROM alert_devices WHERE endpoint NOT IN (SELECT endpoint FROM alert_devices ORDER BY created_at DESC LIMIT ?)",
      )
      .bind(MAX_DEVICES),
  ]);
  if (quiet) return json({ ok: true });
  const status = await push(db, endpoint.href, await signingKey(db), now).catch((error) => {
    console.error("alert failed", String(error));
    return 0;
  });
  return json({ ok: true, sent: status >= 200 && status < 300, status, kept: status !== 404 && status !== 410 });
}
