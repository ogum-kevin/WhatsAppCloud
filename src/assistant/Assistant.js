// Puts the steps together: understand the message, search the manuals, answer.
const { understand } = require('./understand');
const { answer } = require('./answer');
const replies = require('./fixedReplies');

class Assistant {
    /**
     * @param {{client: import('@anthropic-ai/sdk').default, index: {ready: boolean, search: Function}}} deps
     */
    constructor({ client, index }) {
        this.client = client;
        this.index = index;
    }

    /**
     * @param {{text: string, image?: object, currentModel?: string, history?: object[]}} input
     * @returns {Promise<{reply: string, model: string|null}>} reply text and the printer model now in use
     */
    async handle({ text, image, currentModel, history = [] }) {
        const query = await understand(this.client, { text, image, currentModel });
        const model = query.printer_model || currentModel || null;

        if (!query.is_printer_question && !image) return { reply: replies.HELP, model };
        if (!this.index.ready) return { reply: replies.NO_INDEX, model };

        const search = this.index.search({
            model,
            code: query.error_code,
            terms: query.search_terms,
        });
        if (search.hits.length === 0) return { reply: replies.notFound({ query: { ...query, printer_model: model }, search }), model };

        const reply = await answer(this.client, {
            text,
            image,
            query: { ...query, printer_model: model },
            search,
            history,
        });
        return { reply: reply || replies.FAILED, model };
    }
}

module.exports = { Assistant };
