const MAX_BODY_BYTES = 2048;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 8;
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

function reply(status, message) {
  return Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

async function readLimited(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { return null; }
}

async function subscribe({ request, env }) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return reply(403, 'Unable to process this request.');
  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) return reply(415, 'Please submit the form again.');
  const data = await readLimited(request);
  if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.email !== 'string' || (data.website !== undefined && typeof data.website !== 'string')) return reply(400, 'Please enter a valid email address.');
  const email = data.email.trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email) || email.split('@')[0].length > 64 || email.includes('..')) return reply(400, 'Please enter a valid email address.');
  const success = 'You’re on the list! We’ll let you know when Florilegium launches.';
  if (data.website) return reply(200, success);
  if (!env.DB) return reply(503, 'The list is temporarily unavailable. Please try again later.');
  try {
    const now = Date.now();
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const day = Math.floor(now / 86400000);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day}:${ip}`));
    const key = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    const limit = await env.DB.prepare(`INSERT INTO launch_rate_limits (client_key, window_start, requests) VALUES (?, ?, 1)
      ON CONFLICT(client_key) DO UPDATE SET
        requests = CASE WHEN window_start <= ? THEN 1 ELSE requests + 1 END,
        window_start = CASE WHEN window_start <= ? THEN excluded.window_start ELSE window_start END
      RETURNING requests`).bind(key, now, now - WINDOW_MS, now - WINDOW_MS).first();
    if (limit.requests > MAX_REQUESTS) return reply(429, 'Too many attempts. Please try again later.');
    await env.DB.prepare('INSERT INTO launch_subscribers (email) VALUES (?) ON CONFLICT(email) DO NOTHING').bind(email).run();
    if (Math.random() < 0.01) {
      try { await env.DB.prepare('DELETE FROM launch_rate_limits WHERE window_start < ?').bind(now - 2 * 86400000).run(); } catch { /* Cleanup must not turn a saved subscription into an error. */ }
    }
    return reply(200, success);
  } catch {
    return reply(503, 'The list is temporarily unavailable. Please try again later.');
  }
}

export function onRequest(context) {
  if (context.request.method !== 'POST') return reply(405, 'Method not allowed.');
  return subscribe(context);
}
