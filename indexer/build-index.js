#!/usr/bin/env node
// Builds (or updates) the manual index from the PDFs on the network drive.
//
//   node indexer/build-index.js --manuals "Z:\Manuals" [--out data/manuals.db] [--upload]
//
// Run it on a computer inside the network that can see the drive. Only new or
// changed PDFs are read again. With --upload, the finished index is sent to
// the bot server (BOT_SERVER_URL and ADMIN_TOKEN from .env).
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { findPdfs } = require('./findPdfs');
const { extractPages } = require('./pdfText');
const { IndexWriter } = require('./IndexWriter');
const { uploadIndex } = require('./upload');

function parseArgs(argv) {
    const args = { manuals: process.env.MANUALS_DIR, out: 'data/manuals.db', upload: false };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--manuals') args.manuals = argv[++i];
        else if (argv[i] === '--out') args.out = argv[++i];
        else if (argv[i] === '--upload') args.upload = true;
    }
    return args;
}

async function buildIndex({ manuals, out, log = console.log }) {
    if (!manuals || !fs.existsSync(manuals)) throw new Error(`Manuals folder not found: ${manuals}`);
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });

    const writer = new IndexWriter(out);
    const known = writer.known();
    const pdfs = findPdfs(manuals);
    const counts = { added: 0, updated: 0, unchanged: 0, removed: 0, failed: 0 };

    for (const pdf of pdfs) {
        const before = known.get(pdf.relPath);
        known.delete(pdf.relPath);
        if (before && before.size === pdf.size && before.mtime === pdf.mtime) {
            counts.unchanged++;
            continue;
        }
        try {
            const pages = await extractPages(new Uint8Array(fs.readFileSync(pdf.fullPath)));
            writer.put({ ...pdf, pages });
            counts[before ? 'updated' : 'added']++;
            log(`${before ? 'Updated' : 'Added'} ${pdf.relPath} (${pages.length} pages)`);
        } catch (err) {
            counts.failed++;
            log(`Could not read ${pdf.relPath}: ${err.message}`);
        }
    }
    for (const gone of known.keys()) {
        writer.remove(gone);
        counts.removed++;
        log(`Removed ${gone}`);
    }

    const scanned = writer.scannedManuals();
    writer.finish();
    return { ...counts, total: pdfs.length, scanned };
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const result = await buildIndex(args);
    console.log(
        `\n${result.total} PDFs: ${result.added} added, ${result.updated} updated, ` +
            `${result.unchanged} unchanged, ${result.removed} removed, ${result.failed} failed.`
    );
    if (result.scanned.length) {
        console.log('\nThese manuals are mostly scanned images, so their text cannot be searched yet.');
        console.log('Run them through OCR first (for example `ocrmypdf in.pdf out.pdf`):');
        for (const m of result.scanned) console.log(`  ${m.path} (${m.empty_pages}/${m.pages} pages without text)`);
    }
    if (args.upload) {
        const { BOT_SERVER_URL: serverUrl, ADMIN_TOKEN: token } = process.env;
        if (!serverUrl || !token) throw new Error('Set BOT_SERVER_URL and ADMIN_TOKEN to upload.');
        console.log(`\nUploading to ${serverUrl} ...`);
        console.log(await uploadIndex({ dbPath: args.out, serverUrl, token }));
    }
}

if (require.main === module) {
    main().catch((err) => {
        console.error(err.message);
        process.exit(1);
    });
}

module.exports = { buildIndex };
