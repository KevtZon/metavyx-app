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
