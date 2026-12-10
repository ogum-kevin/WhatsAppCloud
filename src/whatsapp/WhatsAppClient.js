// Calls the Meta WhatsApp Cloud API: send text, mark as read, download photos.
const { splitText } = require('./splitText');

class WhatsAppClient {
    /**
     * @param {{accessToken: string, phoneNumberId: string, graphApiVersion: string}} options
     * @param {typeof fetch} [fetchImpl] for tests
     */
    constructor({ accessToken, phoneNumberId, graphApiVersion }, fetchImpl = fetch) {
        this.token = accessToken;
        this.phoneNumberId = phoneNumberId;
        this.base = `https://graph.facebook.com/${graphApiVersion}`;
        this.fetch = fetchImpl;
    }

    async _post(path, body) {
        const res = await this.fetch(`${this.base}/${path}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(`WhatsApp API ${res.status}: ${json.error?.message || 'request failed'}`);
        return json;
    }

    /** Send text, split into several messages if it is too long. */
    async sendText(to, text) {
        for (const part of splitText(text)) {
            await this._post(`${this.phoneNumberId}/messages`, {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to,
                type: 'text',
                text: { preview_url: false, body: part },
            });
        }
    }

    /** Blue ticks plus a typing indicator while the answer is prepared. */
    async markReadAndTyping(messageId) {
        await this._post(`${this.phoneNumberId}/messages`, {
            messaging_product: 'whatsapp',
            status: 'read',
            message_id: messageId,
            typing_indicator: { type: 'text' },
        });
    }

    /** Download a photo the technician sent. @returns {{data: Buffer, mimeType: string}} */
    async downloadMedia(mediaId) {
        const metaRes = await this.fetch(`${this.base}/${mediaId}`, {
            headers: { Authorization: `Bearer ${this.token}` },
        });
        const meta = await metaRes.json();
        if (!metaRes.ok || !meta.url) throw new Error(`Media lookup failed: ${meta.error?.message || metaRes.status}`);
        const fileRes = await this.fetch(meta.url, { headers: { Authorization: `Bearer ${this.token}` } });
        if (!fileRes.ok) throw new Error(`Media download failed: ${fileRes.status}`);
        return { data: Buffer.from(await fileRes.arrayBuffer()), mimeType: meta.mime_type || 'image/jpeg' };
    }
}

module.exports = { WhatsAppClient };
