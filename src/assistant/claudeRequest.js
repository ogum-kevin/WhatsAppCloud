// Settings shared by every Claude call: model, effort, and the server-side
// fallback that re-runs a request on another model if the first one declines.
const config = require('../config');

function baseRequest() {
    return {
        model: config.claude.model,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: config.claude.effort },
    };
}

/** Text of a Claude response, or '' when it declined. */
function responseText(response) {
    if (response.stop_reason === 'refusal') return '';
    return response.content
        .filter((b) => b.type === 'text')
        .map((b) => b.text)
        .join('')
        .trim();
}

/** Content blocks for a technician's message: optional photo, then text. */
function userContent(text, image) {
    const blocks = [];
    if (image) {
        blocks.push({
            type: 'image',
            source: { type: 'base64', media_type: image.mimeType, data: image.data.toString('base64') },
        });
    }
    blocks.push({ type: 'text', text: text || '(photo only, no text)' });
    return blocks;
}

module.exports = { baseRequest, responseText, userContent };
