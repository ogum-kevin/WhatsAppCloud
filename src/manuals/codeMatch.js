// Matching error codes the way technicians type them against the way manuals print them.
const { escapeRegex } = require('./normalise');

/**
 * Turn an error code as typed into a regex that also finds the manual's spelling.
 * "E35", "e-035", "Fault 35" and "0035" all match a line that says "E0035" or "35".
 * `needle` is a plain substring used to narrow the search before the regex runs.
 */
function codePattern(code) {
    const raw = (code || '').trim();
    if (!raw) return null;

    const simple = raw.match(/^([A-Za-z]*)[\s\-.:#]*0*(\d+)$/);
    if (simple) {
        const [, prefix, number] = simple;
        // Words such as "fault" or "alarm" are not part of the code itself.
        const isWord = prefix.length > 2;
        // No letters typed: still allow the manual's own short prefix ("35" finds "E35").
        const letters = prefix && !isWord ? escapeRegex(prefix) : '[A-Za-z]{1,2}';
        const prefixPart = `(?:${letters}[\\s\\-.]?)?`;
        return {
            regex: new RegExp(`(?<![A-Za-z0-9])${prefixPart}0*${number}(?![0-9])`, 'gi'),
            needle: number,
        };
    }

    // Anything else ("49.4C02", "F2.1"): match literally, allowing any separator.
    const parts = raw.split(/[\s\-.]+/).filter(Boolean);
    return {
        regex: new RegExp(`(?<![A-Za-z0-9])${parts.map(escapeRegex).join('[\\s\\-.]?')}(?![A-Za-z0-9])`, 'gi'),
        needle: parts[0],
    };
}

const CONTEXT_WORDS =
    /\b(fault|error|alarm|warning|alert|code|cause|remedy|action|solution|corrective|description|message)\b/i;

/** How strongly a page is about this code. Fault-table rows and fault words count most. */
function scorePage(text, regex) {
    let score = 0;
    for (const line of text.split('\n')) {
        regex.lastIndex = 0;
        const m = regex.exec(line);
        if (!m) continue;
        score += 1;
        if (m.index <= 3) score += 3; // the line starts with the code: likely a table row
        if (CONTEXT_WORDS.test(line)) score += 2;
    }
    if (score && CONTEXT_WORDS.test(text)) score += 2;
    return score;
}

module.exports = { codePattern, scorePage };
