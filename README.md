# Why shared expenses stay open

A product management project on one Splitwise goal: raise the share of expenses that are fully settled within 7 days.

- **Same Page** (`/`): paste what a group said about money, check the ledger, answer what only the group can decide, pick a date, and copy one closing message.
- **Discovery engine** (`/engine/`): findings, evidence, grounded questions, live coding of new posts, and a golden set to label by hand.
- **[Evidence log](research/evidence-log.md)**, **[survey summary](research/survey-summary.md)**, **[user test script](research/user-testing.md)**, **[deck](deck/NL_Splitwise.pdf)**

A student concept, not affiliated with Splitwise. It never moves money or messages anyone.

## How it works

The model reads language and returns JSON that must match a schema. Code does everything that has to be right: sums, transfers, quote checks and counts.

| Part | File |
|---|---|
| Prompts and schemas for the MVP | `lib/settle.js` |
| Sums and checks on model output | `public/shared/ledger.js` |
| Codebook for the discovery engine | `pipeline/prompts/extract.md` |
| Collect, screen, code, count | `pipeline/collect.py`, `screen.py`, `extract.py`, `analyse.py` |

Text pasted into the site goes to Google's Gemini API. The site itself stores nothing.

## Run it

Needs Node 22 or later, with no packages to install. Copy `.env.example` to `.env.local` and add a Gemini key.

```bash
npm run dev     # http://localhost:4173
npm test        # sums and checks, no key needed
npm run eval    # scores the model on 8 test chats, needs a key
```

`python3 pipeline/pages.py` republishes the research notes on the site, and `python3 deck/build.py` rebuilds the deck.

## Deploy

Import this repo in Vercel, choose the **Other** preset, and add `GEMINI_API_KEY` as an environment variable. No build command is needed.

## What came from the earlier project

This replaces [RecallLab](https://github.com/Sarthak05-ux/Product-Discovery), a discovery tool about finding photos. We kept its rules (cite every claim, keep source links, count in code, never pad the numbers) and rebuilt the rest. Its 9 records were written into the page and its chat answers were fixed text, with no model behind them.
