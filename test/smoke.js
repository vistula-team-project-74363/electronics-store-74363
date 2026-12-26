// End-to-end check: starts this app twice (A and B) with in-memory data,
// points each one at the other's API, and checks CRUD plus the integration
// in both directions, then stops B to check that A survives an outage.
const { spawn } = require('child_process');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const A = 'http://localhost:4101', B = 'http://localhost:4102';

function start(port, partnerUrl, name) {
  const env = { ...process.env, PORT: String(port), PARTNER_API_URL: partnerUrl, PARTNER_NAME: name, PARTNER_TIMEOUT_MS: '2000', SUPABASE_URL: '', SUPABASE_KEY: '' };
  const p = spawn(process.execPath, ['server.js'], { cwd: root, env, stdio: 'ignore' });
  return p;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function j(url, opts) { const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts }); return { status: r.status, body: r.status === 204 ? null : await r.json() }; }

(async () => {
  const a = start(4101, `${B}/api/products`, 'App B');
  const b = start(4102, `${A}/api/products`, 'App A');
  await wait(1200);
  try {
    let r = await j(`${A}/api/products`); assert.equal(r.status, 200); assert.equal(r.body.length, 3);
    r = await j(`${A}/api/products`, { method: 'POST', body: JSON.stringify({ name: 'Webcam', price: 199.99, quantity: 4 }) });
    assert.equal(r.status, 201); const id = r.body.id;
    r = await j(`${A}/api/products/${id}`, { method: 'PUT', body: JSON.stringify({ price: 189 }) }); assert.equal(r.body.price, 189);
    r = await j(`${A}/api/products`, { method: 'POST', body: JSON.stringify({ name: '', price: -1 }) }); assert.equal(r.status, 400);
    r = await j(`${A}/api/products/999`); assert.equal(r.status, 404);

    r = await j(`${B}/api/external-products`); assert.equal(r.body.available, true);
    assert.ok(r.body.products.some(p => p.name === 'Webcam'), 'B sees the product created in A');
    r = await j(`${A}/api/external-products`); assert.equal(r.body.available, true); assert.equal(r.body.products.length, 3);

    r = await j(`${A}/api/products/${id}`, { method: 'DELETE' }); assert.equal(r.status, 204);

    b.kill(); await wait(500);
    r = await j(`${A}/api/external-products`); assert.equal(r.body.available, false);
    r = await j(`${A}/api/products`); assert.equal(r.status, 200, 'local products still work while partner is down');
    console.log('All checks passed: CRUD, validation, integration A<->B, partner outage handled.');
  } catch (e) {
    console.error('FAILED:', e.message); process.exitCode = 1;
  } finally {
    a.kill(); b.kill();
  }
})();
