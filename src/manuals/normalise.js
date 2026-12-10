/** Lowercase and keep only letters and digits, so "VJ-1580 Plus" becomes "vj1580plus". */
function normalise(s) {
    return (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { normalise, escapeRegex };
