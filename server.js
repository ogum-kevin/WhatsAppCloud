// Starts the WhatsApp printer-manual assistant.
const fs = require('fs');
const Anthropic = require('@anthropic-ai/sdk').default;
const config = require('./src/config');
const { createApp } = require('./src/app');
const { LiveIndex } = require('./src/manuals/LiveIndex');
const { StateStore } = require('./src/state/StateStore');
const { WhatsAppClient } = require('./src/whatsapp/WhatsAppClient');
const { Assistant } = require('./src/assistant/Assistant');
const { MessageHandler } = require('./src/MessageHandler');
const { PerPhoneQueue } = require('./src/perPhoneQueue');

fs.mkdirSync(config.dataDir, { recursive: true });

const index = new LiveIndex(config.indexPath);
const state = new StateStore(config.statePath);
const whatsapp = new WhatsAppClient(config.whatsapp);
const assistant = new Assistant({ client: new Anthropic(), index });
const handler = new MessageHandler({ whatsapp, assistant, state, allowedNumbers: config.allowedNumbers });
const queue = new PerPhoneQueue();

const app = createApp({
    config,
    index,
    onMessage: (msg) => queue.run(msg.from, () => handler.handle(msg)),
});

app.listen(config.port, () => {
    const { manuals, pages } = index.stats();
    console.log(`Listening on port ${config.port}. Manual index: ${manuals} manuals, ${pages} pages.`);
});
