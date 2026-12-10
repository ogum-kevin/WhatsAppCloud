// WhatsApp text messages are limited to 4096 characters; split longer answers
// at paragraph or line breaks so nothing is cut mid-sentence.
const LIMIT = 4000;

function splitText(text, limit = LIMIT) {
    const parts = [];
    let rest = text.trim();
    while (rest.length > limit) {
        let cut = rest.lastIndexOf('\n\n', limit);
        if (cut < limit / 2) cut = rest.lastIndexOf('\n', limit);
        if (cut < limit / 2) cut = rest.lastIndexOf(' ', limit);
        if (cut <= 0) cut = limit;
        parts.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
    }
    if (rest) parts.push(rest);
    return parts;
}

module.exports = { splitText };
