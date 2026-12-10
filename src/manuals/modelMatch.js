// Picking the manuals that belong to the printer model a technician named.
const { normalise } = require('./normalise');

/**
 * Manuals whose folder or file name mentions the model.
 * Tokens with digits ("1580", "a420i") must all appear in the path; plain words
 * ("videojet") only count when no token has digits. Returns [] when nothing fits.
 * @param {string} model as typed, e.g. "Videojet 1580"
 * @param {{search_key: string}[]} manuals
 */
function matchManuals(model, manuals) {
    if (!model) return [];
    const tokens = model.split(/[\s/,]+/).map(normalise).filter(Boolean);
    const numeric = tokens.filter((t) => /\d/.test(t));
    const required = numeric.length ? numeric : tokens;
    if (!required.length) return [];

    const exact = manuals.filter((m) => required.every((t) => m.search_key.includes(t)));
    if (exact.length || numeric.length === 0) return exact;

    // "1580C" typed but the folder only says "1580": retry with the digits alone.
    const digits = numeric.map((t) => t.replace(/\D/g, '')).filter((t) => t.length >= 2);
    if (!digits.length) return [];
    return manuals.filter((m) => digits.every((t) => m.search_key.includes(t)));
}

module.exports = { matchManuals };
