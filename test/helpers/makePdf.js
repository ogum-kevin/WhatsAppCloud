// Writes a small PDF with one entry per page, for tests.
const fs = require('fs');
const PDFDocument = require('pdfkit');

function makePdf(file, pages) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ autoFirstPage: false });
        const stream = fs.createWriteStream(file);
        stream.on('finish', resolve);
        stream.on('error', reject);
        doc.pipe(stream);
        for (const lines of pages) {
            doc.addPage();
            for (const line of lines) doc.text(line);
        }
        doc.end();
    });
}

module.exports = { makePdf };
