// Replies that need no AI: help text and "nothing found in the manuals".

const HELP =
    '👋 Send me the printer model and the code on the screen, for example:\n' +
    '*Videojet 1580 E0035*\n\n' +
    'You can also send a photo of the error screen. I remember your printer, so for the next code just send the code.\n' +
    'Send *printer <model>* to switch printers, or *help* to see this again.';

function notFound({ query, search }) {
    const code = query.error_code ? `code *${query.error_code}*` : 'that problem';
    const model = query.printer_model ? ` for the *${query.printer_model}*` : '';
    let text = `I couldn't find ${code} in the manuals${model}.`;
    if (query.printer_model && !search.modelMatched) {
        text += `\n\nI don't have a manual whose name matches "${query.printer_model}". Check the model, or ask the office to add its manual.`;
    } else if (!query.printer_model) {
        text += '\n\nWhich printer model is it? Send the model and the code together, e.g. *Domino Ax350i E123*.';
    } else {
        text += '\n\nCheck the code on the screen, or send a photo of it.';
    }
    return text;
}

const NO_INDEX = "The manuals haven't been loaded yet, so I can't look anything up. Please tell the office.";

const FAILED = 'Sorry, something went wrong while I was looking that up. Please try again in a minute.';

module.exports = { HELP, notFound, NO_INDEX, FAILED };
