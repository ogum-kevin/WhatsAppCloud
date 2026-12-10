// What the bot remembers between messages, kept in SQLite so a restart loses nothing:
// each technician's current printer and last few exchanges, and which
// WhatsApp message ids were already handled (Meta sometimes delivers twice).
const Database = require('better-sqlite3');

const HISTORY_TURNS = 6; // messages kept for follow-up questions
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // forget the conversation after 12 hours idle

class StateStore {
    constructor(dbPath) {
        this.db = new Database(dbPath);
        this.db.pragma('journal_mode = WAL');
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS sessions (
                phone TEXT PRIMARY KEY,
                model TEXT,
                history TEXT NOT NULL DEFAULT '[]',
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS seen_messages (id TEXT PRIMARY KEY, at INTEGER NOT NULL);
        `);
    }

    /** True the first time a message id is seen, false for repeats. */
    firstTime(messageId) {
        const now = Date.now();
        this.db.prepare('DELETE FROM seen_messages WHERE at < ?').run(now - 7 * 24 * 60 * 60 * 1000);
        return this.db.prepare('INSERT OR IGNORE INTO seen_messages (id, at) VALUES (?, ?)').run(messageId, now).changes === 1;
    }

    /** @returns {{model: string|null, history: {role: string, text: string}[]}} */
    getSession(phone) {
        const row = this.db.prepare('SELECT model, history, updated_at FROM sessions WHERE phone = ?').get(phone);
        if (!row) return { model: null, history: [] };
        const stale = Date.now() - row.updated_at > SESSION_TTL_MS;
        // The printer is kept; old conversation is dropped so it doesn't confuse new questions.
        return { model: row.model, history: stale ? [] : JSON.parse(row.history) };
    }

    setModel(phone, model) {
        const { history } = this.getSession(phone);
        this._save(phone, model, history);
    }

    addExchange(phone, model, question, reply) {
        const { history } = this.getSession(phone);
        history.push({ role: 'user', text: question }, { role: 'assistant', text: reply });
        this._save(phone, model, history.slice(-HISTORY_TURNS));
    }

    _save(phone, model, history) {
        this.db
            .prepare(
                `INSERT INTO sessions (phone, model, history, updated_at) VALUES (?, ?, ?, ?)
                 ON CONFLICT(phone) DO UPDATE SET model = excluded.model, history = excluded.history, updated_at = excluded.updated_at`
            )
            .run(phone, model, JSON.stringify(history), Date.now());
    }

    close() {
        this.db.close();
    }
}

module.exports = { StateStore };
