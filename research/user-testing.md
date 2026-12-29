# User test script (3 or more people, about 12 minutes each)

**Who:** people who shared a trip or meal with friends in the last 3 months and kept track in chat or memory. Include at least one whose balance is still open.

**Before you start.** Say: "I'm testing the page, not you. Please swap names for initials. Don't paste phone numbers, UPI IDs or bank details. You can stop at any time. May I note what you do, without your name?"

1. Ask: "Tell me about the last shared expense that is still open, or took over a week." Listen. Don't mention the page yet.
2. Open the site. Say: "Use this to sort that expense out. Think aloud." Then stay quiet.
3. Watch for: do they paste or type? Which figures do they check first? Do they answer the questions or skip them? Do they pick a date easily?
4. When a message appears, ask: "Would you post this in your group? What would you change first?"
5. Ask: "How would it feel to receive this message as someone who owes money?"
6. Ask: "What did it get wrong?" Then have them press **Copy test summary** and paste it to you. It holds counts only.

**Write down for each person**

| Field | Example of what to write |
|---|---|
| Who | P1, trip of 6, still open |
| Task | Settle hotel, cab and two dinners |
| Result | Finished in 6 min. 1 wrong payer corrected. Would post after editing |
| Learned | Wanted to hide the total. Unsure what "assumed" meant |

Put the results in `research/results.json` under `user_tests`, then run `python3 deck/build.py`.
