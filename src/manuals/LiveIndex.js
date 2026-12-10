// Holds the open manual index and swaps in a new file when one is uploaded,
// without restarting the bot.
const fs = require('fs');
const Database = require('better-sqlite3');
const { ManualIndex } = require('./ManualIndex');

class LiveIndex {
    constructor(dbPath) {
        this.dbPath = dbPath;
        this.current = new ManualIndex(dbPath);
    }

    get ready() {
        return this.current.ready;
    }

    search(query) {
        return this.current.search(query);
    }

    stats() {
        return this.current.stats();
    }

    /** Check an uploaded file is a manual index, then put it in place and reopen. */
    replaceWith(tempPath) {
        const check = new Database(tempPath, { readonly: true, fileMustExist: true });
        try {
            check.prepare('SELECT COUNT(*) FROM manuals').get();
            check.prepare('SELECT COUNT(*) FROM pages_fts').get();
        } finally {
            check.close();
        }
        this.current.close();
        fs.renameSync(tempPath, this.dbPath);
        this.current = new ManualIndex(this.dbPath);
        return this.stats();
    }
}

module.exports = { LiveIndex };
