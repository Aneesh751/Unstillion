# Unstellion — Version 3

A browser-based Unstable Universe rarity game. Version 3 keeps the native HTML/CSS/JavaScript module structure and the JSON-driven question bank.

## Run locally

Serve this folder over HTTP (do not open `index.html` directly from the filesystem):

```bash
python -m http.server 8000
```

Open <http://localhost:8000>.

## Gameplay

- Each Daily Dive randomly selects seven unique questions from the full bank in `src/data/questions.json`.
- Each question has a 25-second timer and accepts one valid answer. An accepted answer triggers the armor rarity upgrade reveal before the next prompt.
- Incorrect and empty answers do not end the question; the timer continues.
- Rarity tiers are Untrimmed, Copper, Iron, Gold, Diamond and Unstable; Unstable is limited to one answer per question.
- Points are awarded based on answer rarity and contribute to the final score.
- Daily Dive records are stored locally in the browser.

## Expanding the question bank

Edit `src/data/questions.json` to add or update questions and accepted answers. The built-in bank is loaded by `src/js/modules/questions.js`; the game samples seven unique prompts from the bank and requires at least seven complete questions. Each answer's rarity sets its point value automatically; a question can have at most one Unstable answer.

See [`QUESTION_BANK_GUIDE.md`](./QUESTION_BANK_GUIDE.md) for the JSON template and rarity point table. The current bank contains 17 prompts; add further verified lore entries to make the pool larger and increase run variety.

## Project structure

- `index.html` — landing page, daily gameplay, results and records views
- `src/css/main.css` — shared visual system
- `src/css/game.css` — landing page, focused gameplay and rarity reveal styling
- `src/js/main.js` — random run selection, timers, scoring, rarity reveals and navigation
- `src/js/modules/answers.js` — exact and alias matching
- `src/js/modules/questions.js` — question-bank import and validation
- `src/js/modules/rarity-subtitles.js` — saved rarity-subtitle loading
- `src/js/modules/storage.js` — defensive local storage and prototype-record migration
- `src/data/questions.json` — editable question and answer bank

## Notes

- No backend, account, build step or JavaScript framework is required.
- Lore entries and rarity assignments should be checked and expanded by the project owner; no unverified entries are generated automatically.
- Google Fonts are loaded remotely; system fallbacks remain available offline.
