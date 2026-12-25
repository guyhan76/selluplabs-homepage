// Small helpers shared by the inquiry and order APIs.

export const json = (data, status = 200, headers = {}) =>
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
export const sha256 = async (text) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
export const hmac = async (secret, text) => {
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
export const sameText = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const minutesAgo = (now, minutes) => new Date(now - minutes * 60_000).toISOString();

export async function clientKey(request, now) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const day = new Date(now).toISOString().slice(0, 10);
  return (await sha256(`${day}|${ip}`)).slice(0, 32);
}

// Browsers always send Origin on POST/PATCH/DELETE; reject other sites.
export function fromThisSite(request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

export const clean = (value, max) =>
  typeof value === "string" ? value.replace(/\u0000/g, "").trim().slice(0, max + 1) : "";
