// Reads a PDF and returns its text page by page, keeping line breaks so
// fault-code tables stay one row per line.

let pdfjsPromise;
function loadPdfjs() {
    // pdfjs-dist ships as an ES module; the legacy build runs in plain Node.
    pdfjsPromise ??= import('pdfjs-dist/legacy/build/pdf.mjs');
    return pdfjsPromise;
}

/** Join pdf.js text items into lines, starting a new line when the baseline moves. */
function itemsToText(items) {
    const lines = [];
    let current = '';
    let lastY = null;
    for (const item of items) {
        if (typeof item.str !== 'string') continue;
        const y = item.transform ? Math.round(item.transform[5]) : lastY;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && current) {
            lines.push(current);
            current = '';
        }
        if (current && item.str && !current.endsWith(' ') && !item.str.startsWith(' ')) current += ' ';
        current += item.str;
        lastY = y;
        if (item.hasEOL) {
            lines.push(current);
            current = '';
        }
    }
    if (current) lines.push(current);
    return lines
        .map((l) => l.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n');
}

/**
 * @param {Uint8Array} data the PDF file's bytes
 * @returns {Promise<string[]>} one string per page, '' for pages without text
 */
async function extractPages(data) {
    const pdfjs = await loadPdfjs();
    const task = pdfjs.getDocument({ data, useSystemFonts: true, verbosity: 0 });
    try {
        const doc = await task.promise;
        const pages = [];
        for (let i = 1; i <= doc.numPages; i++) {
            const page = await doc.getPage(i);
            const content = await page.getTextContent();
            pages.push(itemsToText(content.items));
            page.cleanup();
        }
        return pages;
    } finally {
        await task.destroy();
    }
}

module.exports = { extractPages, itemsToText };
