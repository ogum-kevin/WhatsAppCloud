const test = require('node:test');
const assert = require('node:assert');
const { matchManuals } = require('../src/manuals/modelMatch');
const { normalise } = require('../src/manuals/normalise');

const manuals = ['Videojet/1580/Service Manual.pdf', 'Videojet/1860/Operator Manual.pdf', 'Domino/Ax350i/Manual.pdf'].map(
    (p, id) => ({ id, path: p, search_key: normalise(p) })
);
const paths = (model) => matchManuals(model, manuals).map((m) => m.path);

test('matches by model number', () => {
    assert.deepStrictEqual(paths('Videojet 1580'), ['Videojet/1580/Service Manual.pdf']);
    assert.deepStrictEqual(paths('Domino ax 350i'), ['Domino/Ax350i/Manual.pdf']);
    assert.deepStrictEqual(paths('Ax350i'), ['Domino/Ax350i/Manual.pdf']);
});

test('falls back to the digits when a suffix is not in the path', () => {
    assert.deepStrictEqual(paths('1580C'), ['Videojet/1580/Service Manual.pdf']);
});

test('brand alone returns every manual of that brand', () => {
    assert.strictEqual(paths('videojet').length, 2);
});

test('unknown model returns nothing', () => {
    assert.deepStrictEqual(paths('Linx 8900'), []);
    assert.deepStrictEqual(paths(''), []);
});
