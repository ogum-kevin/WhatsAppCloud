// Handles one incoming WhatsApp message from start to reply.
const replies = require('./assistant/fixedReplies');

const NOT_ALLOWED = "Sorry, this assistant is only for registered field service technicians.";

class MessageHandler {
    /**
     * @param {{whatsapp: object, assistant: object, state: object, allowedNumbers: string[], log?: Console}} deps
     */
    constructor({ whatsapp, assistant, state, allowedNumbers = [], log = console }) {
        Object.assign(this, { whatsapp, assistant, state, allowedNumbers, log });
    }

    isAllowed(phone) {
        return this.allowedNumbers.length === 0 || this.allowedNumbers.includes(phone);
    }

    async handle(msg) {
        if (!this.state.firstTime(msg.id)) return; // Meta re-delivered it
        if (!this.isAllowed(msg.from)) {
            this.log.warn(`Message from unregistered number ${msg.from}`);
            return this.whatsapp.sendText(msg.from, NOT_ALLOWED);
        }
        if (!msg.text && !msg.imageId) {
            return this.whatsapp.sendText(msg.from, replies.HELP);
        }

        const command = this.command(msg);
        if (command) return this.whatsapp.sendText(msg.from, command);

        await this.whatsapp.markReadAndTyping(msg.id).catch((err) => this.log.warn(err.message));
        try {
            const image = msg.imageId ? await this.whatsapp.downloadMedia(msg.imageId) : undefined;
            const session = this.state.getSession(msg.from);
            const { reply, model } = await this.assistant.handle({
                text: msg.text,
                image,
                currentModel: session.model,
                history: session.history,
            });
            await this.whatsapp.sendText(msg.from, reply);
            this.state.addExchange(msg.from, model, msg.text || '(photo)', reply);
        } catch (err) {
            this.log.error(`Failed to answer ${msg.id}:`, err);
            await this.whatsapp.sendText(msg.from, replies.FAILED).catch(() => {});
        }
    }

    /** "help" and "printer <model>" are answered without Claude. Returns the reply, or null. */
    command(msg) {
        const text = (msg.text || '').trim();
        if (/^(help|menu|start|\?)$/i.test(text)) return replies.HELP;
        const printer = text.match(/^(?:printer|model)\s*[:\-]?\s*(.+)$/i);
        if (printer && !msg.imageId) {
            this.state.setModel(msg.from, printer[1].trim());
            return `OK, your printer is now *${printer[1].trim()}*. Send me the code on the screen.`;
        }
        return null;
    }
}

module.exports = { MessageHandler, NOT_ALLOWED };
