const test = require('node:test');
const assert = require('node:assert');
const { codePattern, scorePage } = require('../src/manuals/codeMatch');

const matches = (code, text) => {
    const { regex } = codePattern(code);
    regex.lastIndex = 0;
    return regex.test(text);
};

test('typed codes match the way manuals print them', () => {
    assert.ok(matches('E35', 'E0035 Ink viscosity too high'));
    assert.ok(matches('e-035', 'E0035 Ink viscosity too high'));
    assert.ok(matches('Fault 35', '35 Ink viscosity too high'));
    assert.ok(matches('0035', 'Fault E35: ink viscosity'));
    assert.ok(matches('49.4C02', 'Error 49.4C02 firmware'));
    assert.ok(matches('F2.1', 'F2-1 Phase fault'));
});

test('codes do not match longer numbers', () => {
    assert.ok(!matches('E35', 'E0350 Gutter fault'));
    assert.ok(!matches('35', 'Part 1350'));
    assert.ok(!matches('E35', 'XE35'));
});

test('a fault-table row scores higher than a passing mention', () => {
    const table = scorePage('Fault code Description\nE35 Viscosity high\nE36 Low pressure', codePattern('E35'));
    const mention = scorePage('See section 35 for installation.', codePattern('E35'));
    assert.ok(table > mention);
});

test('a typed prefix ignores bare numbers in settings tables', () => {
    // Seen in the Videojet 8520 manual: "E9999" must not match a settings range.
    assert.strictEqual(scorePage('HorizontalShift 0 -9999 9999\nLabelLength 107 1 9999', codePattern('E9999')), 0);
    assert.ok(scorePage('E9999 Printhead fault', codePattern('E9999')) > 0);
    assert.ok(scorePage('9999 Printhead fault', codePattern('E9999')) > 0);
});
