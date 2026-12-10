const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const { isValidSignature } = require('../src/whatsapp/signature');
const { parseWebhook } = require('../src/whatsapp/parseWebhook');
const { splitText } = require('../src/whatsapp/splitText');
const { WhatsAppClient } = require('../src/whatsapp/WhatsAppClient');

test('signature check accepts Meta signatures and rejects others', () => {
    const body = Buffer.from('{"a":1}');
    const sig = 'sha256=' + crypto.createHmac('sha256', 'secret').update(body).digest('hex');
    assert.ok(isValidSignature(body, sig, 'secret'));
    assert.ok(!isValidSignature(body, sig, 'other'));
    assert.ok(!isValidSignature(body, undefined, 'secret'));
    assert.ok(!isValidSignature(body, 'sha256=00', 'secret'));
});

test('parses text and image messages, ignores status updates', () => {
    const body = {
        entry: [
            {
                changes: [
                    {
                        value: {
                            contacts: [{ wa_id: '254700000001', profile: { name: 'Tech A' } }],
                            messages: [
                                { id: 'm1', from: '254700000001', timestamp: '1', type: 'text', text: { body: '1580 E35' } },
                                { id: 'm2', from: '254700000001', timestamp: '2', type: 'image', image: { id: 'img9', caption: 'help' } },
                            ],
                        },
                    },
                    { value: { statuses: [{ id: 'm0', status: 'read' }] } },
                ],
            },
        ],
    };
    const msgs = parseWebhook(body);
    assert.strictEqual(msgs.length, 2);
    assert.deepStrictEqual([msgs[0].text, msgs[0].name], ['1580 E35', 'Tech A']);
    assert.deepStrictEqual([msgs[1].imageId, msgs[1].text], ['img9', 'help']);
    assert.deepStrictEqual(parseWebhook({}), []);
});

test('long answers are split at line breaks under the limit', () => {
    const text = Array.from({ length: 50 }, (_, i) => `Line ${i} `.repeat(10)).join('\n');
    const parts = splitText(text, 500);
    assert.ok(parts.length > 1);
    assert.ok(parts.every((p) => p.length <= 500));
    assert.strictEqual(parts.join('\n').replace(/\s+/g, ''), text.replace(/\s+/g, ''));
});

test('client sends text to the Cloud API', async () => {
    const calls = [];
    const fakeFetch = async (url, opts) => {
        calls.push({ url, body: JSON.parse(opts.body) });
        return { ok: true, json: async () => ({}) };
    };
    const wa = new WhatsAppClient({ accessToken: 't', phoneNumberId: '123', graphApiVersion: 'v26.0' }, fakeFetch);
    await wa.sendText('254700000001', 'Hello');
    assert.strictEqual(calls[0].url, 'https://graph.facebook.com/v26.0/123/messages');
    assert.deepStrictEqual(calls[0].body.text, { preview_url: false, body: 'Hello' });
});
