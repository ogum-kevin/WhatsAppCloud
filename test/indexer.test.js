const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { makePdf } = require('./helpers/makePdf');
const { buildIndex } = require('../indexer/build-index');
const { ManualIndex } = require('../src/manuals/ManualIndex');

// Made-up manuals in the shape of real CIJ fault tables.
async function makeManuals(root) {
    fs.mkdirSync(path.join(root, 'Videojet', '1580'), { recursive: true });
    fs.mkdirSync(path.join(root, 'Domino', 'Ax350i'), { recursive: true });
    await makePdf(path.join(root, 'Videojet', '1580', 'Service Manual.pdf'), [
        ['Introduction', 'This manual covers the printer.'],
        [
            'Fault code table',
            'Code Description Cause Remedy',
            'E0035 Viscosity high Solvent level low Top up make-up fluid',
            'E0036 Pressure low Pump worn Replace pump',
        ],
        ['Printhead cleaning', 'Flush the nozzle with make-up fluid.'],
    ]);
    await makePdf(path.join(root, 'Domino', 'Ax350i', 'Manual.pdf'), [
        ['Alarm list', 'E0035 Gutter blocked Clean the gutter'],
    ]);
}

test('builds an index and finds fault codes by model', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'manuals-'));
    const root = path.join(tmp, 'drive');
    const out = path.join(tmp, 'manuals.db');
    await makeManuals(root);

    const first = await buildIndex({ manuals: root, out, log: () => {} });
    assert.strictEqual(first.added, 2);

    const index = new ManualIndex(out);
    assert.deepStrictEqual(
        { manuals: index.stats().manuals, pages: index.stats().pages },
        { manuals: 2, pages: 4 }
    );

    const vj = index.search({ model: 'Videojet 1580', code: 'E35' });
    assert.ok(vj.modelMatched);
    assert.strictEqual(vj.hits[0].manual, 'Service Manual');
    assert.strictEqual(vj.hits[0].page, 2);
    assert.match(vj.hits[0].text, /Top up make-up fluid/);
    assert.ok(vj.hits.every((h) => h.path.startsWith('Videojet/')));

    const domino = index.search({ model: 'Ax350i', code: 'E0035' });
    assert.match(domino.hits[0].text, /Gutter blocked/);

    // Unknown model: search every manual and report that the model did not match.
    const any = index.search({ model: 'Linx 8900', code: '35' });
    assert.strictEqual(any.modelMatched, false);
    assert.strictEqual(any.hits.length, 2);

    // No code: keyword search.
    const words = index.search({ model: '1580', terms: ['nozzle cleaning'] });
    assert.strictEqual(words.hits[0].page, 3);
    index.close();

    // Second run reads nothing again; a deleted PDF is removed.
    fs.rmSync(path.join(root, 'Domino'), { recursive: true });
    const second = await buildIndex({ manuals: root, out, log: () => {} });
    assert.deepStrictEqual([second.unchanged, second.removed, second.added], [1, 1, 0]);
});

test('a missing index is reported as not ready', () => {
    const index = new ManualIndex('/nonexistent/manuals.db');
    assert.strictEqual(index.ready, false);
    assert.deepStrictEqual(index.search({ code: 'E1' }).hits, []);
});
