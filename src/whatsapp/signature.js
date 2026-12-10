// Checks that a webhook call really comes from Meta (X-Hub-Signature-256 header).
const crypto = require('crypto');

/**
 * @param {Buffer} rawBody the request body exactly as received
 * @param {string|undefined} header value of X-Hub-Signature-256, "sha256=<hex>"
 * @param {string} appSecret the Meta app secret
 */
function isValidSignature(rawBody, header, appSecret) {
    if (!appSecret || !header || !rawBody) return false;
    const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(header));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { isValidSignature };
