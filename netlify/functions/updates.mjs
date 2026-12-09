// Leal Updates API.
// GET  /api/updates  -> the last 30 days of updates, newest first (public, read-only)
// POST /api/updates  -> add, edit or delete an update; needs the passcode set in Netlify
//                       as the environment variable LEAL_PASSCODE
import { getStore } from "@netlify/blobs";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";

export const config = { path: "/api/updates" };

const STORE = "leal-updates";
const KEY = "log";
const DAY = 24 * 60 * 60 * 1000;
const SHOW_DAYS = 30;
const MAX_TEXT = 280;
const MAX_ENTRIES = 20000;

// Strong reads make a new post show up right away. If this environment can't do them, fall back once.
let strong = true;

const env = (name) => globalThis.Netlify?.env?.get?.(name) ?? process.env[name];
const store = () => getStore(strong ? { name: STORE, consistency: "strong" } : { name: STORE });

const reply = (status, body, extra = {}) =>
  new Response(body == null ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });

async function load() {
  let res;
  try {
    res = await store().getWithMetadata(KEY, { type: "json" });
  } catch (err) {
    if (!strong || err?.name !== "BlobsConsistencyError") throw err;
    strong = false;
    res = await store().getWithMetadata(KEY, { type: "json" });
  }
  const entries = Array.isArray(res?.data?.entries) ? res.data.entries : [];
  return { entries, etag: res?.etag ?? null, exists: !!res };
}

function recent(entries) {
  const since = Date.now() - (SHOW_DAYS + 1) * DAY;
  const list = entries.filter((e) => e.t >= since).sort((a, b) => b.t - a.t);
  return { entries: list, more: list.length < entries.length };
}

const etagOf = (body) => '"' + createHash("sha1").update(JSON.stringify(body)).digest("base64url") + '"';
const digest = (s) => createHash("sha256").update(String(s)).digest();
const clean = (s) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");
const okTime = (t, now) => Number.isFinite(t) && t <= now + 2 * 60 * 1000 && t >= now - 400 * DAY;

export default async (req) => {
  try {
    if (req.method === "GET") {
      const body = recent((await load()).entries);
      const etag = etagOf(body);
      if (req.headers.get("if-none-match") === etag) return reply(304, null, { etag });
      return reply(200, body, { etag });
    }
    if (req.method !== "POST") return reply(405, { error: "method" }, { allow: "GET, POST" });

    const passcode = env("LEAL_PASSCODE");
    if (!passcode) return reply(503, { error: "no_passcode" });
    const given = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!given || !timingSafeEqual(digest(given), digest(passcode))) {
      await new Promise((r) => setTimeout(r, 700)); // slows down guessing
      return reply(401, { error: "passcode" });
    }

    let input;
    try {
      input = await req.json();
    } catch {
      return reply(400, { error: "body" });
    }
    const action = input?.action;
    if (action === "check") return reply(200, { ok: true });

    // Read, change, then write only if nobody else wrote in between; retry a few times if they did.
    for (let attempt = 0; attempt < 4; attempt++) {
      const now = Date.now();
      const { entries, etag, exists } = await load();
      let next;
      if (action === "add" || action === "edit") {
        const text = clean(input.text);
        if (!text || text.length > MAX_TEXT) return reply(400, { error: "text" });
        const t = action === "add" && input.t == null ? now : Number(input.t);
        if (!okTime(t, now)) return reply(400, { error: "time" });
        if (action === "add") {
          next = entries.concat([{ id: randomUUID(), t, text }]).slice(-MAX_ENTRIES);
        } else {
          if (!entries.some((e) => e.id === input.id)) return reply(404, { error: "missing" });
          next = entries.map((e) => (e.id === input.id ? { id: e.id, t, text } : e));
        }
      } else if (action === "delete") {
        if (!entries.some((e) => e.id === input.id)) return reply(404, { error: "missing" });
        next = entries.filter((e) => e.id !== input.id);
      } else {
        return reply(400, { error: "action" });
      }
      const when = exists ? (etag ? { onlyIfMatch: etag } : {}) : { onlyIfNew: true };
      const result = await store().setJSON(KEY, { v: 1, entries: next }, when);
      if (result.modified) return reply(200, recent(next));
    }
    return reply(409, { error: "busy" });
  } catch (err) {
    console.error(err);
    return reply(500, { error: "server" });
  }
};
