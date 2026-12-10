// Tables of the manual index: one SQLite file holding every manual's text, page by page.
module.exports = `
CREATE TABLE IF NOT EXISTS manuals (
    id INTEGER PRIMARY KEY,
    path TEXT NOT NULL UNIQUE,      -- path relative to the manuals folder
    title TEXT NOT NULL,            -- file name without extension
    search_key TEXT NOT NULL,       -- normalised path, used to match printer models
    pages INTEGER NOT NULL,
    empty_pages INTEGER NOT NULL,   -- pages with no text (probably scanned images)
    size INTEGER NOT NULL,
    mtime INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pages (
    manual_id INTEGER NOT NULL REFERENCES manuals(id) ON DELETE CASCADE,
    page_no INTEGER NOT NULL,
    text TEXT NOT NULL,
    PRIMARY KEY (manual_id, page_no)
);
CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(
    text, manual_id UNINDEXED, page_no UNINDEXED, tokenize = 'trigram'
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
`;
