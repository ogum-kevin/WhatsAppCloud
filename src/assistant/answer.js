// Step 2: write the reply from the manual pages the search found.
const { ANSWER } = require('./prompts');
const { baseRequest, responseText, userContent } = require('./claudeRequest');

const MAX_PAGE_CHARS = 6000;

function excerptsBlock(hits) {
    return hits
        .map(
            (h) =>
                `<excerpt manual="${h.manual}" page="${h.page}" file="${h.path}">\n` +
                `${h.text.slice(0, MAX_PAGE_CHARS)}\n</excerpt>`
        )
        .join('\n\n');
}

/**
 * @param {import('@anthropic-ai/sdk').default} client
 * @param {{text: string, image?: object, query: object, search: object, history?: {role: string, text: string}[]}} input
 * @returns {Promise<string>} WhatsApp-ready text ('' if Claude declined)
 */
async function answer(client, { text, image, query, search, history = [] }) {
    const lookup = [
        `Printer model: ${query.printer_model || 'not given'}` +
            (query.printer_model && !search.modelMatched ? ' (no manual for this model; excerpts are from other manuals)' : ''),
        `Error code: ${query.error_code || 'none'}`,
    ].join('\n');

    const messages = [
        ...history.map((h) => ({ role: h.role, content: h.text })),
        {
            role: 'user',
            content: [
                { type: 'text', text: `${excerptsBlock(search.hits)}\n\n${lookup}` },
                ...userContent(text, image),
            ],
        },
    ];

    const response = await client.beta.messages.create({
        ...baseRequest(),
        max_tokens: 4000,
        system: ANSWER,
        messages,
    });
    return responseText(response);
}

module.exports = { answer, excerptsBlock };
