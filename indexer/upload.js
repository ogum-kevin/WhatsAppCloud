// Sends a finished index file to the bot's server, which runs outside the network.
const fs = require('fs');

async function uploadIndex({ dbPath, serverUrl, token }) {
    const url = new URL('/admin/manual-index', serverUrl);
    const res = await fetch(url, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' },
        body: fs.readFileSync(dbPath),
    });
    const body = await res.text();
    if (!res.ok) throw new Error(`Upload failed (${res.status}): ${body}`);
    return body;
}

module.exports = { uploadIndex };
