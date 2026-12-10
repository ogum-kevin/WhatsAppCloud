const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { MessageHandler, NOT_ALLOWED } = require('../src/MessageHandler');
const { StateStore } = require('../src/state/StateStore');
const { PerPhoneQueue } = require('../src/perPhoneQueue');

function setup({ allowedNumbers = [], reply = 'answer', model = 'Videojet 1580' } = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'state-'));
    const state = new StateStore(path.join(dir, 'state.db'));
    const sent = [];
    const asked = [];
    const whatsapp = {
        sendText: async (to, text) => sent.push({ to, text }),
        markReadAndTyping: async () => {},
        downloadMedia: async () => ({ data: Buffer.from('img'), mimeType: 'image/jpeg' }),
    };
    const assistant = { handle: async (input) => (asked.push(input), { reply, model }) };
    const handler = new MessageHandler({ whatsapp, assistant, state, allowedNumbers, log: { warn() {}, error() {} } });
    return { handler, state, sent, asked };
}

const msg = (id, text, extra = {}) => ({ id, from: '254700000001', text, imageId: null, ...extra });

test('answers, remembers the printer and the exchange', async () => {
    const { handler, state, sent, asked } = setup();
    await handler.handle(msg('a', 'Videojet 1580 E35'));
    assert.deepStrictEqual(sent, [{ to: '254700000001', text: 'answer' }]);
    await handler.handle(msg('b', 'and E36?'));
    assert.strictEqual(asked[1].currentModel, 'Videojet 1580');
    assert.strictEqual(asked[1].history.length, 2);
    assert.strictEqual(state.getSession('254700000001').history.length, 4);
});

test('ignores a message delivered twice', async () => {
    const { handler, sent } = setup();
    await handler.handle(msg('a', 'E35'));
    await handler.handle(msg('a', 'E35'));
    assert.strictEqual(sent.length, 1);
});

test('only registered technicians get answers', async () => {
    const { handler, sent, asked } = setup({ allowedNumbers: ['254799999999'] });
    await handler.handle(msg('a', 'E35'));
    assert.strictEqual(sent[0].text, NOT_ALLOWED);
    assert.strictEqual(asked.length, 0);
});

test('"printer <model>" sets the printer without Claude', async () => {
    const { handler, state, sent, asked } = setup();
    await handler.handle(msg('a', 'printer Domino Ax350i'));
    assert.match(sent[0].text, /Domino Ax350i/);
    assert.strictEqual(state.getSession('254700000001').model, 'Domino Ax350i');
    assert.strictEqual(asked.length, 0);
});

test('photos are downloaded and passed on', async () => {
    const { handler, asked } = setup();
    await handler.handle(msg('a', '', { imageId: 'img1' }));
    assert.strictEqual(asked[0].image.mimeType, 'image/jpeg');
});

test('one technician\'s messages run in order', async () => {
    const q = new PerPhoneQueue();
    const order = [];
    const slow = q.run('1', () => new Promise((r) => setTimeout(() => (order.push('first'), r()), 30)));
    const fast = q.run('1', async () => order.push('second'));
    await Promise.all([slow, fast]);
    assert.deepStrictEqual(order, ['first', 'second']);
});
