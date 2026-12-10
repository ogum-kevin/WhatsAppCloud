# WhatsApp printer manual assistant

Field service technicians send a printer's error code over WhatsApp, for example
`Videojet 1580 E0035` or a photo of the error screen, and get back the likely
causes and the fix from that printer's service manual, with the manual name and page.

Built for continuous inkjet (CIJ) printers first, but it works with any manuals that are PDFs.
It uses Meta's WhatsApp Cloud API and Claude.

## How it works

```
 Network drive (PDF manuals)                          Cloud server
 ───────────────────────────                          ─────────────────────────────
 indexer/build-index.js  ──── uploads manuals.db ───▶ /admin/manual-index
   reads every PDF page                                      │
                                                             ▼
 Technician ── WhatsApp ── Meta ── webhook ─▶ understand (Claude: model, code)
                                                ─▶ search the manual index
                                                ─▶ answer (Claude, from those pages only)
                                                ─▶ reply on WhatsApp
```

The manuals stay on the drive. A PC inside the network reads them into one
SQLite file and uploads it to the bot, which runs outside the network.

## Project layout

| Folder | What it does |
|---|---|
| `indexer/` | Finds PDFs, extracts each page's text, writes the index, uploads it |
| `src/manuals/` | The index: schema, error-code matching, model matching, search |
| `src/whatsapp/` | Cloud API client, webhook parsing, signature check, long-message splitting |
| `src/assistant/` | Claude steps: understand the message, answer from manual pages; fixed replies |
| `src/state/` | Each technician's current printer and recent conversation, repeat-message guard |
| `src/routes/` | Webhook and admin (index upload) endpoints |
| `src/MessageHandler.js` | One incoming message from start to reply |
| `server.js` | Wires it all together |

## Setup

1. `npm install` (Node 20 or newer), then copy `.env.example` to `.env` and fill it in.
2. **Name the manual folders by brand and model.** The bot picks manuals by matching
   the model the technician types against folder and file names, e.g.
   `Videojet/1580/Service Manual.pdf`, `Domino/Ax350i/Fault codes.pdf`.
3. **Start the bot** on the server: `npm start`. Keep `DATA_DIR` on a persistent disk.
4. **Connect WhatsApp:** in the Meta app dashboard, set the webhook URL to
   `https://<your server>/whatsapp_callback_url`, the verify token to `META_WA_VERIFY_TOKEN`,
   and subscribe to `messages`.
5. **Build and upload the index** on a PC that can see the drive:
   `npm run build-index -- --manuals "Z:\Manuals" --upload`.
   Re-run it (for example nightly with Task Scheduler) to pick up new or changed manuals;
   unchanged PDFs are skipped. It lists scanned manuals with no text: run those through
   OCR (for example `ocrmypdf`) first.

## What technicians can send

- `Videojet 1580 E0035`: model and code
- `E0036`: just a code; the bot remembers their printer
- a photo of the error screen
- `printer Domino Ax350i`: switch printers
- `help`

## Tests

`npm test` runs the unit and integration tests with made-up manuals. They do not call
WhatsApp or Claude.
