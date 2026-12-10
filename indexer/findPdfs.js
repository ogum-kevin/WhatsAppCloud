// Lists every PDF under the manuals folder (a mapped or mounted network drive).
const fs = require('fs');
const path = require('path');

/** @returns {{fullPath: string, relPath: string, size: number, mtime: number}[]} */
function findPdfs(root) {
    const found = [];
    const walk = (dir) => {
        let entries;
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch (err) {
            console.warn(`Skipping ${dir}: ${err.message}`);
            return;
        }
        for (const entry of entries) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.isFile() && /\.pdf$/i.test(entry.name)) {
                const stat = fs.statSync(full);
                found.push({
                    fullPath: full,
                    // Forward slashes so the index is the same on Windows and Linux.
                    relPath: path.relative(root, full).split(path.sep).join('/'),
                    size: stat.size,
                    mtime: Math.floor(stat.mtimeMs),
                });
            }
        }
    };
    walk(root);
    return found.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

module.exports = { findPdfs };
