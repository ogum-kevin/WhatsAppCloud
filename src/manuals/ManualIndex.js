// Read side of the manual index: finds the pages that answer a technician's question.
const fs = require('fs');
const Database = require('better-sqlite3');
const SCHEMA = require('./schema');
const { codePattern, scorePage } = require('./codeMatch');
const { matchManuals } = require('./modelMatch');

class ManualIndex {
    /** Opens the index read-only. If the file does not exist yet, `ready` is false. */
    constructor(dbPath) {
        this.dbPath = dbPath;
        this.db = fs.existsSync(dbPath) ? new Database(dbPath, { readonly: true }) : null;
    }

    get ready() {
        return Boolean(this.db);
    }

    close() {
        if (this.db) this.db.close();
        this.db = null;
    }

    stats() {
        if (!this.db) return { manuals: 0, pages: 0, builtAt: null };
        return {
            manuals: this.db.prepare('SELECT COUNT(*) AS n FROM manuals').get().n,
            pages: this.db.prepare('SELECT COUNT(*) AS n FROM pages').get().n,
            builtAt: this.db.prepare("SELECT value FROM meta WHERE key = 'built_at'").get()?.value || null,
        };
    }

    listManuals() {
        if (!this.db) return [];
        return this.db.prepare('SELECT id, path, title, search_key FROM manuals ORDER BY path').all();
    }

    /**
     * Find the manual pages that best answer a question.
     * Tries the exact error code first, then falls back to keyword search.
     * When the model matches no manual, searches every manual and says so.
     * @param {{model?: string, code?: string, terms?: string[], limit?: number}} q
     */
    search({ model, code, terms = [], limit = 4 }) {
        if (!this.db) return { modelMatched: false, manuals: [], hits: [] };
        const all = this.listManuals();
        const manuals = matchManuals(model, all);
        const modelMatched = manuals.length > 0;
        const ids = modelMatched ? manuals.map((m) => m.id) : null;

        let hits = code ? this._searchCode(code, ids) : [];
        if (hits.length === 0) hits = this._searchTerms([code, ...terms].filter(Boolean), ids);

        const byId = new Map(all.map((m) => [m.id, m]));
        return {
            modelMatched,
            manuals,
            hits: hits.slice(0, limit).map((h) => ({
                manual: byId.get(h.manual_id)?.title,
                path: byId.get(h.manual_id)?.path,
                page: h.page_no,
                text: h.text,
                score: h.score,
            })),
        };
    }

    _manualFilter(ids) {
        if (!ids) return { sql: '', params: [] };
        return { sql: ` AND manual_id IN (${ids.map(() => '?').join(',')})`, params: ids };
    }

    _searchCode(code, ids) {
        const pattern = codePattern(code);
        if (!pattern) return [];
        const f = this._manualFilter(ids);
        const rows =
            pattern.needle.length >= 3
                ? // The trigram index makes this LIKE fast.
                  this.db
                      .prepare(`SELECT manual_id, page_no, text FROM pages_fts WHERE text LIKE ?${f.sql}`)
                      .all(`%${pattern.needle}%`, ...f.params)
                : this.db.prepare(`SELECT manual_id, page_no, text FROM pages WHERE 1=1${f.sql}`).all(...f.params);
        return rows
            .map((r) => ({ ...r, score: scorePage(r.text, pattern) }))
            .filter((r) => r.score > 0)
            .sort((a, b) => b.score - a.score);
    }

    _searchTerms(terms, ids) {
        const words = terms
            .flatMap((t) => t.split(/\s+/))
            .map((t) => t.replace(/"/g, '').trim())
            .filter((t) => t.length >= 3); // trigram search needs 3+ characters
        if (!words.length) return [];
        const quoted = words.map((w) => `"${w}"`);
        // Pages with every word first ("no information printed" finds that error
        // row, not every page that says "printed"); any word only if none has all.
        const all = this._match(quoted.join(' AND '), ids);
        return all.length || words.length === 1 ? all : this._match(quoted.join(' OR '), ids);
    }

    _match(query, ids) {
        const f = this._manualFilter(ids);
        return this.db
            .prepare(
                `SELECT manual_id, page_no, text, bm25(pages_fts) AS rank FROM pages_fts
                 WHERE pages_fts MATCH ?${f.sql} ORDER BY rank LIMIT 20`
            )
            .all(query, ...f.params)
            .map((r) => ({ manual_id: r.manual_id, page_no: r.page_no, text: r.text, score: -r.rank }));
    }
}

module.exports = { ManualIndex, SCHEMA };
