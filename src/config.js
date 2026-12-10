require('dotenv').config();
const path = require('path');

function list(value) {
    return (value || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

const dataDir = path.resolve(process.env.DATA_DIR || './data');

module.exports = {
    port: Number(process.env.PORT) || 3000,

    // Meta WhatsApp Cloud API
    whatsapp: {
        accessToken: process.env.META_WA_ACCESS_TOKEN,
        phoneNumberId: process.env.META_WA_SENDER_PHONE_NUMBER_ID,
        verifyToken: process.env.META_WA_VERIFY_TOKEN,
        appSecret: process.env.META_APP_SECRET,
        graphApiVersion: process.env.META_GRAPH_API_VERSION || 'v26.0',
    },

    // Only these numbers (digits only, with country code) get answers.
    // Leave empty to answer anyone who messages the number.
    allowedNumbers: list(process.env.ALLOWED_TECHNICIAN_NUMBERS).map((n) => n.replace(/\D/g, '')),

    // Claude
    claude: {
        model: process.env.CLAUDE_MODEL || 'claude-opus-5-5',
        effort: process.env.CLAUDE_EFFORT || 'low',
    },

    // Shared secret the indexer uses to upload a new manual index.
    adminToken: process.env.ADMIN_TOKEN,

    dataDir,
    indexPath: path.join(dataDir, 'manuals.db'),
    statePath: path.join(dataDir, 'state.db'),
};
