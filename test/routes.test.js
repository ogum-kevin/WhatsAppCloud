const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../src/app');
const { LiveIndex } = require('../src/manuals/LiveIndex');
const { IndexWriter } = require('../indexer/IndexWriter');

const quiet = { warn() {}, info() {}, error() {} };

async function start(t, { appSecret = 'app-secret' } = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'app-'));
    const index = new LiveIndex(path.join(dir, 'manuals.db'));
    const received = [];
    const config = { whatsapp: { verifyToken: 'verify-me', appSecret }, adminToken: 'admin-token' };
    const app = createApp({ config, index, onMessage: async (m) => received.push(m), log: quiet });
    const server = app.listen(0);
    t.after(() => server.close());
    const base = `http://127.0.0.1:${server.address().port}`;
    return { base, index, received, dir };
}

const payload = JSON.stringify({
    entry: [{ changes: [{ value: { messages: [{ id: 'm1', from: '2547', type: 'text', text: { body: 'E35' } }] } }] }],
});
const sign = (body, secret = 'app-secret') => 'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');

test('webhook verification handshake', async (t) => {
    const { base } = await start(t);
    const ok = await fetch(`${base}/whatsapp_callback_url?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42`);
    assert.strictEqual(await ok.text(), '42');
    const bad = await fetch(`${base}/whatsapp_callback_url?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=42`);
    assert.strictEqual(bad.status, 403);
});

test('signed messages are accepted, unsigned rejected', async (t) => {
    const { base, received } = await start(t);
    const post = (headers) =>
        fetch(`${base}/whatsapp_callback_url`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: payload });
    assert.strictEqual((await post({ 'x-hub-signature-256': sign(payload) })).status, 200);
    assert.strictEqual((await post({ 'x-hub-signature-256': sign(payload, 'other') })).status, 401);
    assert.strictEqual((await post({})).status, 401);
    await new Promise((r) => setImmediate(r));
    assert.deepStrictEqual(received.map((m) => m.text), ['E35']);
});

test('manual index upload needs the admin token and a valid file', async (t) => {
    const { base, index, dir } = await start(t);
    assert.strictEqual(index.ready, false);

    const upload = (body, token = 'admin-token') =>
        fetch(`${base}/admin/manual-index`, { method: 'PUT', headers: { authorization: `Bearer ${token}` }, body });

    assert.strictEqual((await upload(Buffer.from('x'), 'wrong')).status, 401);
    assert.strictEqual((await upload(Buffer.from('not a database'))).status, 400);

    const built = path.join(dir, 'built.db');
    const writer = new IndexWriter(built);
    writer.put({ relPath: 'Linx/8900/Manual.pdf', size: 1, mtime: 1, pages: ['F12 Phase error'] });
    writer.finish();
    const res = await upload(fs.readFileSync(built));
    assert.strictEqual(res.status, 200);
    assert.strictEqual((await res.json()).manuals, 1);
    assert.strictEqual(index.ready, true);
    assert.strictEqual(index.search({ model: 'Linx 8900', code: 'F12' }).hits[0].page, 1);
});
