# Advocate Voice Draft

Dictate legal drafts in English. Handles voice commands, legal spelling and wording, and A4 page setting.

## Run

1. Copy `.env.example` to `.env` and put your Deepgram API key in it.
2. `node server.js` (Node 18 or newer, no packages to install).
3. Open http://localhost:8765 in Chrome or Edge.

Without a key the app uses the browser's free speech recognition.

## Read Me and auto-save

A Read Me popup opens with the app (also on the **Read Me** button). On first use, choose a folder; each draft is
auto-saved there as a `.docx`. Needs Chrome or Edge on a computer. The browser may ask you to allow saving again
after reopening.

## Each user's own key

The app also runs as a static page (no server). Each user pastes their own Deepgram key under **Voice**; it is kept in
that browser's local storage only. Drafts stay on the user's computer. Use Chrome or Edge, and not on a shared computer.

## Voice commands

- `next point`, `next paragraph`, `new line`, `centre heading`
- `backspace`, `delete last word`, `delete last sentence`, `scratch that`
- `full stop`, `comma`, `semicolon`, `colon`, `question mark`, open/close `bracket` and `quote`
- `insert prayer`, `insert verification`, `insert place and date`, `insert affidavit opening`
- `stop listening`
- `heading`, `first point` (only as the first words after a pause)

## Files

- `index.html` - the editor, speech engines, page setting, Word export
- `words.txt` - English word list for the spell checker, built from SCOWL; licence in `NOTICE-words.txt`
- `engine.js` - command parsing, legal autocorrect, page presets
- `server.js` - local server; keeps the Deepgram key and issues short-lived tokens

## Status and limits

- The Deepgram connection has not yet been tested with a real key.
- Page-setting defaults are not checked against any court's rules; verify before filing.
- Word export and auto-save are real `.docx` files, built in the browser with no library. Opened and checked in Word; layout still needs a human look.
- The server listens on this computer only and has no login. Do not expose it online as it is.
