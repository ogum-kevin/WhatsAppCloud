const test = require('node:test');
const assert = require('node:assert');
const { Assistant } = require('../src/assistant/Assistant');
const { excerptsBlock } = require('../src/assistant/answer');

// A stand-in for the Anthropic client that records requests and returns canned output.
function fakeClient(parsed, answerText = '*E0035: Viscosity high*') {
    const calls = { parse: [], create: [] };
    return {
        calls,
        beta: {
            messages: {
                parse: async (req) => (calls.parse.push(req), { parsed_output: parsed, stop_reason: 'end_turn' }),
                create: async (req) => (
                    calls.create.push(req),
                    { stop_reason: 'end_turn', content: [{ type: 'text', text: answerText }] }
                ),
            },
        },
    };
}

const hit = { manual: 'Service Manual', path: 'Videojet/1580/Service Manual.pdf', page: 2, text: 'E0035 Viscosity high' };

test('answers from the manual pages the search found', async () => {
    const client = fakeClient({ is_printer_question: true, printer_model: 'Videojet 1580', error_code: 'E35', search_terms: [] });
    const searches = [];
    const index = { ready: true, search: (q) => (searches.push(q), { modelMatched: true, hits: [hit] }) };
    const out = await new Assistant({ client, index }).handle({ text: '1580 E35' });

    assert.strictEqual(out.reply, '*E0035: Viscosity high*');
    assert.strictEqual(out.model, 'Videojet 1580');
    assert.deepStrictEqual(searches[0], { model: 'Videojet 1580', code: 'E35', terms: [] });
    const sent = JSON.stringify(client.calls.create[0].messages);
    assert.match(sent, /E0035 Viscosity high/);
    assert.strictEqual(client.calls.create[0].fallbacks, 'default');
});

test('remembers the current printer when only a code is sent', async () => {
    const client = fakeClient({ is_printer_question: true, printer_model: null, error_code: 'E36', search_terms: [] });
    const searches = [];
    const index = { ready: true, search: (q) => (searches.push(q), { modelMatched: true, hits: [hit] }) };
    const out = await new Assistant({ client, index }).handle({ text: 'E36', currentModel: 'Videojet 1580' });
    assert.strictEqual(searches[0].model, 'Videojet 1580');
    assert.strictEqual(out.model, 'Videojet 1580');
});

test('says so without calling Claude again when nothing is found', async () => {
    const client = fakeClient({ is_printer_question: true, printer_model: 'Linx 8900', error_code: 'F9', search_terms: [] });
    const index = { ready: true, search: () => ({ modelMatched: false, hits: [] }) };
    const out = await new Assistant({ client, index }).handle({ text: 'linx 8900 F9' });
    assert.match(out.reply, /couldn't find code \*F9\*/);
    assert.match(out.reply, /don't have a manual/);
    assert.strictEqual(client.calls.create.length, 0);
});

test('greetings get the help text', async () => {
    const client = fakeClient({ is_printer_question: false, printer_model: null, error_code: null, search_terms: [] });
    const out = await new Assistant({ client, index: { ready: true, search: () => assert.fail() } }).handle({ text: 'hi' });
    assert.match(out.reply, /Send me the printer model/);
});

test('excerpts carry the manual name and page', () => {
    assert.match(excerptsBlock([hit]), /manual="Service Manual" page="2"/);
});
