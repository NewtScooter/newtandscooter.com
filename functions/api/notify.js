// Florilegium notify-at-launch email capture.
// Cloudflare Pages Function: POST /api/notify  { "email": "...", "source": "florilegium" }
// Stores signups in the D1 database bound as DB (see schema.sql).
// No external dependencies.

const MAX_BODY_BYTES = 2048;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

let schemaReady = false;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

async function ensureSchema(db) {
  if (schemaReady) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS notify_signups (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         email TEXT NOT NULL UNIQUE,
         source TEXT,
         created_at TEXT NOT NULL DEFAULT (datetime('now'))
       )`
    )
    .run();
  schemaReady = true;
}

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!env.DB) {
    return json({ ok: false, error: "Signups aren't set up yet. Please try again later." }, 503);
  }

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return json({ ok: false, error: "Request too large." }, 413);
  }

  let data;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) {
      return json({ ok: false, error: "Request too large." }, 413);
    }
    data = JSON.parse(text);
  } catch {
    return json({ ok: false, error: "Invalid request." }, 400);
  }

  // Honeypot: real visitors never fill this hidden field. Pretend success.
  if (typeof data.website === "string" && data.website.trim() !== "") {
    return json({ ok: true, message: "You're on the list. We'll email you at launch." });
  }

  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: "Please enter a valid email address." }, 400);
  }

  const source =
    typeof data.source === "string" && data.source.trim()
      ? data.source.trim().slice(0, 64)
      : "florilegium";

  try {
    await ensureSchema(env.DB);
    const result = await env.DB
      .prepare("INSERT OR IGNORE INTO notify_signups (email, source) VALUES (?1, ?2)")
      .bind(email, source)
      .run();

    if (result.meta && result.meta.changes === 0) {
      return json({ ok: true, already: true, message: "You're already on the list." });
    }
    return json({ ok: true, message: "You're on the list. We'll email you at launch." });
  } catch {
    return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
  }
}

export async function onRequest(context) {
  if (context.request.method === "POST") return onRequestPost(context);
  return json({ ok: false, error: "Method not allowed." }, 405);
}
