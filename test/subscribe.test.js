import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/api/subscribe.js';

function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('migrations/0001_launch_subscribers.sql', 'utf8'));
  return {
    sqlite,
    prepare(sql) { return { bind(...values) { return {
      async first() { return sqlite.prepare(sql).get(...values); },
      async run() { return sqlite.prepare(sql).run(...values); }
    }; } }; }
  };
}
function request(data, options = {}) {
  return new Request('https://newtandscooter.com/api/subscribe', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1', ...options.headers },
    body: JSON.stringify(data), ...options
  });
}
const invoke = (db, req) => onRequest({ request: req, env: { DB: db } });

test('normalizes, persists and deduplicates addresses, with UTC timestamps', async () => {
  const db = database();
  for (const email of ['  Reader@Example.COM ', 'reader@example.com']) {
    const res = await invoke(db, request({ email }));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).message, 'You’re on the list! We’ll let you know when Florilegium launches.');
  }
  const rows = db.sqlite.prepare('SELECT email, subscribed_at FROM launch_subscribers').all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].email, 'reader@example.com');
  assert.match(rows[0].subscribed_at, /^\d{4}-\d\d-\d\dT.*Z$/);
});

test('rejects malformed requests, cross-origin requests and oversized bodies', async () => {
  const db = database();
  for (const email of ['bad', 'a..b@example.com', 'a@-example.com', 'x'.repeat(65) + '@example.com']) {
    assert.equal((await invoke(db, request({ email }))).status, 400);
  }
  assert.equal((await invoke(db, request({ email: 'a@example.com' }, {headers: {'Content-Type': 'application/json', Origin: 'https://evil.example'}}))).status, 403);
  assert.equal((await invoke(db, request({ email: 'a@example.com', extra: 'x'.repeat(3000) }))).status, 400);
  assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM launch_subscribers').get().n, 0);
});

test('honeypot and request limits prevent automated inserts', async () => {
  const db = database();
  assert.equal((await invoke(db, request({email:'bot@example.com', website:'spam'}))).status, 200);
  for (let i = 0; i < 8; i++) assert.equal((await invoke(db, request({email:`test${i}@example.com` }))).status, 200);
  assert.equal((await invoke(db, request({email:'extra@example.com'}))).status, 429);
  assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM launch_subscribers').get().n, 8);
});

test('does not expose subscriber data or claim success without a database', async () => {
  const db = database();
  assert.equal((await invoke(db, new Request('https://newtandscooter.com/api/subscribe'))).status, 405);
  assert.equal((await onRequest({request:request({email:'test@example.com'}),env:{}})).status, 503);
});
