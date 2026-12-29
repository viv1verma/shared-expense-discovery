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

**Which model did what.** The 258 screened posts were coded by Claude Opus 5.6 in a Claude Code session, using the prompt in `pipeline/prompts/extract.md`. The live site runs the same prompt and schema on Gemini. The two can disagree, so use **Try it** to compare them.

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
3. **The model is not trusted with sums.** It reads language only. Shares, balances and transfers are calculated in code and tested on 500 random groups. If the AI-written group message contains any number that is not in the ledger, it is thrown away and a plain version is used.

## 4. What the engine cannot tell us

- Expenses that settle quietly leave no post. Only 17 of 162 posts say anything about how long payment took, and all 17 describe slow or abandoned ones.
- First-hand stories about awkwardness and unclear terms come mostly from outside India.
- "Nobody agreed when or how" appears in only 3 posts, yet in 5 of 7 slow expenses in the survey. People may not write about it because they don't notice it. This is the main place where our own research challenged the engine.
