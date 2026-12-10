// Lets the indexer inside the network upload a new manual index.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');

function tokenMatches(header, token) {
    if (!token || !header) return false;
    const a = Buffer.from(header);
    const b = Buffer.from(`Bearer ${token}`);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** @param {{adminToken?: string, index: import('../manuals/LiveIndex').LiveIndex, log?: Console}} options */
function adminRouter({ adminToken, index, log = console }) {
    const router = express.Router();

    router.use((req, res, next) => (tokenMatches(req.get('authorization'), adminToken) ? next() : res.sendStatus(401)));

    router.get('/manual-index', (req, res) => res.json(index.stats()));

    router.put('/manual-index', express.raw({ type: () => true, limit: '2gb' }), (req, res) => {
        const temp = path.join(path.dirname(index.dbPath), `upload-${Date.now()}.db`);
        try {
            fs.writeFileSync(temp, req.body);
            const stats = index.replaceWith(temp);
            log.info(`Manual index replaced: ${stats.manuals} manuals, ${stats.pages} pages`);
            res.json({ ok: true, ...stats });
        } catch (err) {
            fs.rmSync(temp, { force: true });
            res.status(400).json({ ok: false, error: `Not a valid manual index: ${err.message}` });
        }
    });

    return router;
}

module.exports = { adminRouter };
