// Turns a Meta webhook payload into the messages the bot cares about.

/**
 * @returns {{id: string, from: string, name: string, type: string, text: string, imageId: string|null, timestamp: number}[]}
 *   Text, image and interactive replies. Status updates (sent, delivered, read) are ignored.
 */
function parseWebhook(body) {
    const messages = [];
    for (const entry of body?.entry || []) {
        for (const change of entry.changes || []) {
            const value = change.value || {};
            const names = new Map((value.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
            for (const m of value.messages || []) {
                const parsed = {
                    id: m.id,
                    from: m.from,
                    name: names.get(m.from) || '',
                    type: m.type,
                    text: '',
                    imageId: null,
                    timestamp: Number(m.timestamp) || 0,
                };
                if (m.type === 'text') parsed.text = m.text?.body || '';
                else if (m.type === 'image') {
                    parsed.imageId = m.image?.id || null;
                    parsed.text = m.image?.caption || '';
                } else if (m.type === 'interactive') {
                    const reply = m.interactive?.button_reply || m.interactive?.list_reply;
                    parsed.text = reply?.title || '';
                } else if (m.type === 'button') parsed.text = m.button?.text || '';
                messages.push(parsed);
            }
        }
    }
    return messages;
}

module.exports = { parseWebhook };
