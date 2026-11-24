'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createApp } = require('../src/server');

test('páginas públicas: inicio, app e instalar responden 200', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-p-'));
  const app = createApp({ env: { APP_KEY: 'ab'.repeat(32), DATA_DIR: dir, QUIET: '1', NO_JOBS: '1' } });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  for (const p of ['/', '/app', '/equipo', '/instalar', '/instalar.css']) assert.equal((await fetch(base + p)).status, 200, p);
  assert.match(await (await fetch(base + '/instalar')).text(), /iPhone/);
  assert.equal((await fetch(base + '/equipo')).headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.doesNotMatch(await (await fetch(base + '/app.js')).text(), /Soy del equipo/);
  app.server.close();
});

test('estáticos: gzip, ETag y 304', async () => {
  const app = createApp({ env: { APP_KEY: 'ef'.repeat(32), DATA_DIR: require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'mvx-')), QUIET: '1', NO_JOBS: '1' } });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${app.server.address().port}`;
  const r = await fetch(base + '/app.js', { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(r.status, 200); assert.equal(r.headers.get('content-encoding'), 'gzip'); const tag = r.headers.get('etag'); assert.ok(tag);
  assert.ok(Number(r.headers.get('content-length')) < 60000, 'comprimido');
  assert.equal((await fetch(base + '/app.js', { headers: { 'If-None-Match': tag } })).status, 304);
  app.server.close(); app.db.close();
});
