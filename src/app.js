// Builds the Express app from its parts. server.js supplies the real parts; tests supply fakes.
const express = require('express');
const { webhookRouter } = require('./routes/webhook');
const { adminRouter } = require('./routes/admin');

function createApp({ config, index, onMessage, log = console }) {
    const app = express();
    app.get('/health', (req, res) => res.json({ ok: true, index: index.stats() }));
    app.use(
        '/whatsapp_callback_url',
        webhookRouter({ verifyToken: config.whatsapp.verifyToken, appSecret: config.whatsapp.appSecret, onMessage, log })
    );
    app.use('/admin', adminRouter({ adminToken: config.adminToken, index, log }));
    app.use((req, res) => res.status(404).send('Not found'));
    return app;
}

module.exports = { createApp };
