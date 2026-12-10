// Write side of the manual index: adds, replaces and removes manuals.
const path = require('path');
const Database = require('better-sqlite3');
const SCHEMA = require('../src/manuals/schema');
const { normalise } = require('../src/manuals/normalise');

class IndexWriter {
    constructor(dbPath) {
        this.db = new Database(dbPath);
        this.db.pragma('journal_mode = DELETE'); // a single file, safe to copy or upload
        this.db.pragma('foreign_keys = ON');
        this.db.exec(SCHEMA);
    }

    /** relPath -> {size, mtime} for every manual already indexed. */
    known() {
        const rows = this.db.prepare('SELECT path, size, mtime FROM manuals').all();
        return new Map(rows.map((r) => [r.path, { size: r.size, mtime: r.mtime }]));
    }

    /** Replace one manual's pages in a single transaction. */
    put({ relPath, size, mtime, pages }) {
        const title = path.basename(relPath, path.extname(relPath));
        const tx = this.db.transaction(() => {
            this.remove(relPath);
            const { lastInsertRowid: id } = this.db
                .prepare(
                    `INSERT INTO manuals (path, title, search_key, pages, empty_pages, size, mtime)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`
                )
                .run(relPath, title, normalise(relPath), pages.length, pages.filter((p) => !p).length, size, mtime);
            const insertPage = this.db.prepare('INSERT INTO pages (manual_id, page_no, text) VALUES (?, ?, ?)');
            const insertFts = this.db.prepare('INSERT INTO pages_fts (text, manual_id, page_no) VALUES (?, ?, ?)');
            pages.forEach((text, i) => {
                if (!text) return;
                insertPage.run(id, i + 1, text);
                insertFts.run(text, id, i + 1);
            });
        });
        tx();
    }

    remove(relPath) {
        const row = this.db.prepare('SELECT id FROM manuals WHERE path = ?').get(relPath);
        if (!row) return;
        this.db.prepare('DELETE FROM pages_fts WHERE manual_id = ?').run(row.id);
        this.db.prepare('DELETE FROM pages WHERE manual_id = ?').run(row.id);
        this.db.prepare('DELETE FROM manuals WHERE id = ?').run(row.id);
    }

    /** Manuals with many empty pages are probably scans that need OCR first. */
    scannedManuals() {
        return this.db
            .prepare('SELECT path, pages, empty_pages FROM manuals WHERE empty_pages * 2 > pages ORDER BY path')
            .all();
    }

    finish() {
        this.db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('built_at', ?)").run(new Date().toISOString());
        this.db.exec('VACUUM');
        this.db.close();
    }
}

module.exports = { IndexWriter };
