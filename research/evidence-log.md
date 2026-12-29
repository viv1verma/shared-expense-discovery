# AI evidence log

## 1. What the engine analysed

Collected 29 December 2026 from pages and official APIs that allow access. The collector checks `robots.txt` before every page.

| Step | Posts |
|---|---|
| Collected | 870 |
| Left after removing duplicates and very short posts | 699 |
| Passed the rule screen (mentions a group, and money owed or split) | 258 |
| About shared expenses, after coding | 169 |
| Counted, after removing 7 people promoting their own tool | 162 |
| Name at least one reason money stays open | 97 |

| Source | Unique posts | Counted |
|---|---|---|
| Store reviews, India (App Store and Google Play) | 192 | 74 |
| Store reviews, other countries | 55 | 51 |
| Community posts (Hacker News, Stack Exchange), not India-specific | 450 | 37 |
| Two India articles | 2 | 0, background only |

**Left out:** Reddit (robots.txt blocks all automated access), YouTube comments, Apple's review feed, Google Play's review endpoint, Quora, MouthShut and Medium. This is why India volume is small and mostly about apps.

**Which model did what.** The 258 screened posts were coded by Claude Opus 5.6 in a Claude Code session, using the prompt in `pipeline/prompts/extract.md`. The live site runs the same prompt and schema on open models hosted by Groq, with Gemini as backup. The two can disagree, so use **Try it** to compare them.

**Check on the screen.** We read a random 40 of the posts it dropped. One was arguably relevant: a user describing weekend trips with six or more friends.

## 2. Golden set

**Status: waiting for hand labels.** Twenty posts were picked across common, rare, no-barrier and off-topic cases. A person labels them on the site's **Golden set** page, where the engine's answers stay hidden until all 20 are done. The page then shows agreement and each disagreement.

| Measure | Result |
|---|---|
| Relevance agreement | To be filled in after labelling |
| Barrier agreement | To be filled in after labelling |
| Where the engine failed | To be filled in after labelling |

## 3. Where AI output was rejected or corrected

1. **The top-ranked theme was rejected as the opportunity.** App limits, paywalls and bugs lead the count with 64 of 97 posts. All 64 come from store reviews and none from community posts. That reflects where people complain, not why friends don't pay. We now show each source separately, weight them evenly, and let the survey decide.
2. **A quote was wrong.** For a Splitkaro review, the model wrote "it doesn't let me add expenses…" while the post says "it doesn't **really** let me add expenses…". The automatic quote check rejected it, and we replaced it with the exact words. The other 168 quotes matched.
3. **The model got one person's share wrong, so sums moved fully into code.** In a lunch for seven, one person owed only ₹90. `gemini-3.5-flash-lite` got this wrong in 5 of 5 runs: it ignored the ₹90 or turned it into a separate expense. Our first test missed it because it never checked that share. Now the model lists only the shares people stated, and code splits the rest. After the change, both light models were right in 10 of 10 runs, and the test checks the exact share.

### How often the MVP reads a chat correctly

On 30 December 2026 we ran 10 made-up chats through each service. They cover Hinglish, corrections, unequal shares, missing amounts, off-topic text and an instruction hidden in a chat.

| Model | Chats read fully right | What went wrong |
|---|---|---|
| Qwen 3.8 27B on Groq (tried first) | 8 of 10 | Dropped one ₹4,500 expense, and misquoted one line |
| Gemini Flash models (backup) | 19 of 20 | Misquoted one line |

**Now every reading is checked before it is shown.** On the Goa chat, Qwen once shifted the speakers by one: it credited Kabir's ₹14,400 stay to Meher and added a person called "Meher2". Code can prove mistakes like these without knowing the right answer, so a reading with an invented name, a wrong speaker, a false quote or a missed amount now goes to the next model. With this check on, 19 of 20 chats were fully right. Groq was over its free limit for most of that run, so Gemini read most of them. The one miss was the timing label, not an amount.

**Two more silent mistakes, now handled in code.** For a scooty that cost "1600 or 1800", a model filled in ₹1,700 and the page counted it. An amount that is not in the chat, and cannot be worked out from its own line, now stays out of the totals until someone decides. In another run, a model left Zoya's ₹2,000 repayment out of the sums, which made two transfers wrong. Code now reads sentences like "I sent Kabir 2000" itself. A third mistake counted two people's fixed shares as extra expenses. That pattern now triggers another reading.

After these fixes, the full set scored 20 of 20. The runs just before it scored 9 of 10 and 19 of 20. We fixed the code using these same chats, so 20 of 20 shows the known mistakes are handled, not that real chats will all be right.

A later check found the AI asking a question that the chat had already answered: how one person's fixed ₹90 fits a ₹2,870 lunch. It offered ₹2,780, a figure nobody wrote. Any made-up figure in a question now triggers another reading, and that chat then read correctly 7 of 8 times. The eighth had the right amounts but still asked. The full set scored 19 of 20 on that version. The miss left out a ₹4,500 cook bill, which the app shows as "not counted".

Tests also led us to reject three other behaviours:

- **Two Groq models were not used.** On the Goa chat, `gpt-oss-120b` dropped or mis-split the dinners in 4 of 4 runs. `gpt-oss-20b` returned no valid answer.
- **Qwen invented a person** called Yash and asked whether they came to dinner. Questions that name someone who is not in the chat are now removed.
- **Qwen put its own working notes in a group message.** Gemini now writes the message, and anything that reads like working notes is replaced by a plain version.

If the chat contains an amount the model did not count, the page now says so.

We wrote these chats and improved the prompt using them, so real chats will probably score lower.

## 4. What the engine cannot tell us

- Expenses that settle quietly leave no post. Only 17 of 162 posts say anything about how long payment took, and all 17 describe slow or abandoned ones.
- First-hand stories about awkwardness and unclear terms come mostly from outside India.
- "Nobody agreed when or how" appears in only 3 posts, yet in 5 of 7 slow expenses in the survey. People may not write about it because they don't notice it. This is the main place where our own research challenged the engine.
