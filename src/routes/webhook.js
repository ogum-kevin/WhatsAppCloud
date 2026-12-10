// The Meta webhook: verification handshake and incoming messages.
const express = require('express');
const { isValidSignature } = require('../whatsapp/signature');
const { parseWebhook } = require('../whatsapp/parseWebhook');

/**
 * @param {{verifyToken: string, appSecret?: string, onMessage: (msg) => Promise<void>, log?: Console}} options
 */
function webhookRouter({ verifyToken, appSecret, onMessage, log = console }) {
    const router = express.Router();
    if (!appSecret) log.warn('META_APP_SECRET is not set: webhook signatures are NOT checked.');

    // Meta calls this once when you save the webhook URL in the app dashboard.
    router.get('/', (req, res) => {
        const ok = req.query['hub.mode'] === 'subscribe' && verifyToken && req.query['hub.verify_token'] === verifyToken;
        return ok ? res.status(200).send(req.query['hub.challenge']) : res.sendStatus(403);
    });

    router.post('/', express.raw({ type: () => true, limit: '1mb' }), (req, res) => {
        const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
        if (appSecret && !isValidSignature(raw, req.get('x-hub-signature-256'), appSecret)) {
            return res.sendStatus(401);
        }
        let body;
        try {
            body = JSON.parse(raw.toString('utf8'));
        } catch {
            return res.sendStatus(400);
        }
        // Reply to Meta straight away; answering can take several seconds and
        // Meta resends anything not acknowledged quickly.
        res.sendStatus(200);
        for (const msg of parseWebhook(body)) {
            onMessage(msg).catch((err) => log.error('Message handling failed:', err));
        }
    });

    return router;
}

module.exports = { webhookRouter };
