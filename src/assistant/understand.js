// Step 1: read the technician's message (and photo) and pull out the printer
// model, error code and keywords used to search the manuals.
const { z } = require('zod');
const { betaZodOutputFormat } = require('@anthropic-ai/sdk/helpers/beta/zod');
const { UNDERSTAND } = require('./prompts');
const { baseRequest, userContent } = require('./claudeRequest');

const Query = z.object({
    is_printer_question: z.boolean(),
    printer_model: z.string().nullable(),
    error_code: z.string().nullable(),
    search_terms: z.array(z.string()),
});

/**
 * @param {import('@anthropic-ai/sdk').default} client
 * @param {{text: string, image?: {data: Buffer, mimeType: string}, currentModel?: string}} input
 * @returns {Promise<z.infer<typeof Query>>}
 */
async function understand(client, { text, image, currentModel }) {
    const response = await client.beta.messages.parse({
        ...baseRequest(),
        max_tokens: 2000,
        system: UNDERSTAND,
        output_config: { ...baseRequest().output_config, format: betaZodOutputFormat(Query) },
        messages: [
            {
                role: 'user',
                content: [
                    ...userContent(text, image),
                    { type: 'text', text: `Technician's current printer: ${currentModel || 'not known'}` },
                ],
            },
        ],
    });
    if (!response.parsed_output) {
        // Declined or unparseable: treat the whole message as keywords.
        return { is_printer_question: true, printer_model: currentModel || null, error_code: null, search_terms: [text] };
    }
    return response.parsed_output;
}

module.exports = { understand, Query };
