# Why shared expenses stay open

A product management project on one Splitwise goal: raise the share of expenses that are fully settled within 7 days.

- **Same Page** (`/`): paste what a group said about money, check the ledger, answer what only the group can decide, pick a day, and copy one closing message that shows how every number was reached.
- **Discovery engine** (`/engine/`): findings, evidence, grounded questions, live coding of new posts, and a golden set to label by hand.
- **[Evidence log](research/evidence-log.md)**, **[survey summary](research/survey-summary.md)**, **[user test script](research/user-testing.md)**, **[deck](deck/NL_Splitwise.pdf)**

A student concept, not affiliated with Splitwise. It never moves money or messages anyone.

## How it works

The model reads language and returns JSON that must match a schema. Code does everything that has to be right: sums, transfers, quote checks and counts.

| Part | File |
|---|---|
| Prompts and schemas for the MVP | `lib/settle.js` |
| Same Page screens (React, Tailwind, shadcn/ui) | `src/` |
| Discovery engine screens | `src/engine/` |
| Look and colours | `src/index.css`, `public/docs.css` |
| Sums and checks on model output | `lib/ledger.js` |
| Codebook for the discovery engine | `pipeline/prompts/extract.md` |
| Collect, screen, code, count | `pipeline/collect.py`, `screen.py`, `extract.py`, `analyse.py` |

The server tries Groq first, then Gemini, through a short list of models (`lib/llm.js`), so one busy model does not stop the site.

Every reading of a chat is checked in code before it is shown (`faults` in `lib/ledger.js`). An invented name, an amount that is not in the chat, "I paid" credited to the wrong person, a quote that is not in the chat, or an amount nobody counted sends the chat to the next model, up to three readings. The one with the fewest faults is shown, and anything still wrong is marked on the page. A guessed amount never enters the totals: it becomes a question. Code also reads plain repayments ("I sent Kabir 2000") itself, so a model cannot drop one.

**Ask** sends all the coded evidence, which is larger than Groq's free per-minute limit, so on free keys Gemini answers it. Gemini also words the group message, because Qwen on Groq sometimes put its own working notes in it. The model never sees or writes the expense and transfer lines: code fills those in.

Text pasted into the site goes to Groq and to Google's Gemini API. The server stores nothing. The work in progress is kept in the browser tab until it is closed, so a refresh does not lose it.

## Run it

Needs Node 22 or later. Copy `.env.example` to `.env.local` and add a Groq key, a Gemini key, or both.

```bash
npm install
npm run dev     # http://localhost:4173
npm test        # sums and checks, no key needed
npm run eval    # scores 10 test chats, needs a key (RUNS=3 repeats each, SINGLE=1 skips the second reading)
```

`python3 pipeline/pages.py` republishes the research notes on the site, and `python3 deck/build.py` rebuilds the deck.

## Deploy

Import this repo in Vercel, choose the **Other** preset, and add `GROQ_API_KEY` and `GEMINI_API_KEY` as environment variables. `vercel.json` sets the build.

## What came from the earlier project

This replaces [RecallLab](https://github.com/Sarthak05-ux/Product-Discovery), a discovery tool about finding photos. We kept its rules (cite every claim, keep source links, count in code, never pad the numbers) and rebuilt the rest. Its 9 records were written into the page and its chat answers were fixed text, with no model behind them.
