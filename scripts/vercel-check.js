'use strict';

/**
 * Verifies the Vercel entry point: `api/index.js` must work as a bare request
 * handler (no .listen inside it), serving the page, the API and 404s exactly
 * like `server.js` does.
 *
 *   node scripts/vercel-check.js
 */

process.env.DRY_RUN = 'true';
process.env.LOG_REQUESTS = 'false';

const http = require('node:http');
const assert = require('node:assert/strict');

const handler = require('../api/index.js');

async function main() {
  assert.equal(typeof handler, 'function', 'api/index.js must export a request handler');

  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const checks = [];
  const check = async (name, fn) => {
    try {
      await fn();
      checks.push(true);
      console.log(`  \x1b[32mPASS\x1b[0m ${name}`);
    } catch (err) {
      checks.push(false);
      console.log(`  \x1b[31mFAIL\x1b[0m ${name}\n       ${err.message}`);
    }
  };

  console.log(`\nvercel entry point check @ ${base}\n`);

  await check('GET / -> SPA shell', async () => {
    const res = await fetch(`${base}/`);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /<div id="root">/);
  });

  await check('GET /config.json -> redirect config', async () => {
    const res = await fetch(`${base}/config.json`);
    assert.equal(res.status, 200);
    assert.ok((await res.json()).redirect);
  });

  await check('POST /server/api/login.php -> success', async () => {
    const res = await fetch(`${base}/server/api/login.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ session_id: 'VERCEL1', username: 'a@b.c' }).toString()
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).status, 'success');
  });

  await check('GET /server/api/check.php -> pending', async () => {
    const res = await fetch(`${base}/server/api/check.php?session_id=VERCEL1`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).status, 'pending');
  });

  await check('GET /server.js is not served as a file', async () => {
    const res = await fetch(`${base}/server.js`);
    assert.equal(res.status, 404);
  });

  await check('GET /nope -> 404 JSON', async () => {
    const res = await fetch(`${base}/nope`);
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error, 'Not found');
  });

  server.close();
  const failed = checks.filter((ok) => !ok).length;
  console.log(`\n${checks.length - failed}/${checks.length} checks passed\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
