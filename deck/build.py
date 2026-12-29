#!/usr/bin/env python3
"""Build deck/NL_Splitwise.pdf from findings.json and research/results.json. Anything not done yet prints as pending."""
import html, json, pathlib, subprocess, tempfile
D = pathlib.Path(__file__).resolve().parent; ROOT = D.parent
F = json.loads((ROOT / "public/data/findings.json").read_text()); X = json.loads((ROOT / "research/results.json").read_text())
S, U, L = F["survey"], F["funnel"], X["links"]; A = S["slow_by_agreement"]; B = {b["key"]: b for b in F["barriers"]}
N = S["described_slow"]; none = A["vague or none"]; missing = []
e = lambda s: html.escape(str(s))
def link(t, base, path=""):
    if base: return f'<a href="{e(base + path)}">{e(t)}</a>'
    missing.append(f"link: {t}"); return f'<span class="todo">{e(t)}: link pending</span>'
def val(v, what):
    if v not in (None, ""): return e(v)
    missing.append(what); return '<span class="todo">Pending</span>'
slides = []
def slide(title, body, src=""): slides.append(f'<section><h1>{title}</h1>{body}<footer><span>{src}</span><b>{len(slides) + 1}</b></footer></section>')
T = lambda head, rows, cls="": f'<table class="{cls}"><tr>{"".join(f"<th>{h}</th>" for h in head)}</tr>' + "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows) + "</table>"

slide("Shared expenses stay open because groups can see a balance, but never agree to close it",
  T(["Step", "What we learned"], [
    ["Business metric", "Share of Splitwise expenses fully settled within 7 days. One unpaid share keeps the whole expense open."],
    ["Product outcomes", "The app records who owes what. It doesn't get the group to accept the amount or name a day."],
    ["AI discovery", f"{U['used']} public posts counted. App limits are the loudest complaint. Doubt about the amount comes next."],
    ["Primary research", f"{none['n']} of {N} slow expenses had no clear pay-by day. People waited to be asked, or assumed it would even out."],
    ["Problem definition", "A visible balance is not an agreed one, so both sides wait and settling depends on someone asking."],
    ["What we built", "Same Page turns a messy group chat into one checked settlement with a date the group picks."]], "lead"),
  f"Product: Splitwise. {link('Try the MVP', L['site'])} · {link('Discovery engine', L['site'], '/engine/')} · {link('AI evidence log', L['site'], '/evidence-log/')}")

bars = "".join(f'<div class="bar"><span>{n} people share it</span><i style="width:{p * 7.2:.0f}px"></i><b>{p}%</b></div>' for n, p in ((2, 90), (4, 73), (6, 59), (10, 39)))
slide("Every share must be paid, so the weakest link in the group sets the result",
  '<div class="two wideleft"><div>' + T(["What has to happen", "Who controls it", "How we can measure it from outside"], [
    ["1. The expense is entered soon, and correctly", "Product", "Ask when it was added, and what was wrong"],
    ["2. Everyone accepts the amount", "Product and group", "Ask what they checked or doubted"],
    ["<b>3. The group agrees when and how to settle</b>", "<b>Product and group</b>", f"<b>Ask if a day was named: {none['n']} of {N} said no clear day</b>"],
    ["4. Each person has the money", "People", f"Ask why it was slow: {B['cannot_or_wont_pay']['survey']} of {N} were short"],
    ["5. Each person pays", "People", "Ask how and when they paid"],
    ["6. The payment is recorded", "Product", "Ask if the app still shows it open"]]) +
  f'</div><div><h2>If each person who owes has a 90% chance of paying in 7 days</h2><p>Chance the whole expense settles:</p>{bars}<p class="s">Our illustration, not Splitwise data. It assumes people act independently.</p><p>Trips have many payers and one end date. Flats roll over each month. Lunches are small and easy to let slide.</p></div></div>',
  "We chose step 3 because one agreement can move every person in the group at once.")

slide("The engine reads public posts, but code checks every quote and does all the counting",
  '<div class="flow">' + "".join(f"<div><b>{n}</b>{t}</div>" for n, t in ((U["fetched"], "posts collected"), (U["unique"], "after removing duplicates"), (U["passed_screen"], "passed a rule screen"), (U["relevant"], "about shared expenses"), (U["used"], "counted, without tool promoters"), (F["with_barrier"], "name a reason money stays open"))) + "</div>" +
  '<div class="two"><div><h2>How a theme is formed</h2><ul><li>AI codes each post against 10 fixed barriers, group type, role and speed.</li><li>It must copy a supporting quote. Code rejects any quote not found in the post.</li><li>Counts are computed in code, and people promoting a tool are removed.</li><li>Anyone can question the evidence or code new posts on the live page.</li></ul></div>'
  f'<div><h2>How we handle the two biases</h2><ul><li><b>Complaints are over-represented.</b> Each source is shown separately and weighted evenly.</li><li><b>Quiet settlements leave no trace.</b> Only {F["speed"].get("slow", 0) + F["speed"].get("never", 0)} of {U["used"]} posts mention timing, all slow. The survey asked about fast ones too.</li><li><b>Human check on 20 posts.</b> Barrier agreement: {val(X["golden"]["barrier_agree"], "golden set result")}.</li></ul></div></div>',
  f"Sources: App Store, Google Play, Hacker News, Stack Exchange. Not Reddit: its rules block automated access. {link('Test the engine', L['site'], '/engine/')}")

order = ["app_friction", "amount_doubt", "awkward_to_ask", "waiting_to_be_asked", "cannot_or_wont_pay", "no_agreed_terms", "assumed_to_balance", "too_small"]
rows = "".join(f'<div class="cmp"><span>{e(B[k]["label"])}</span><div><i class="p" style="width:{B[k]["even_share"] * 7.5:.0f}px"></i>{B[k]["even_share"]}% <small>({B[k]["public"]} {"post" if B[k]["public"] == 1 else "posts"})</small></div><div>' + (f'<i class="v" style="width:{B[k]["survey"] / N * 500:.0f}px"></i>{B[k]["survey"]} of {N}' if B[k]["survey"] is not None else "<small>Not asked</small>") + "</div></div>" for k in order)
slide("Public posts shout about app limits. People with a slow expense describe something else",
  f'<div class="cmp head"><span>Why money stays open</span><div>Public posts naming a barrier ({F["with_barrier"]})</div><div>Survey, slow expenses ({N})</div></div>{rows}'
  f'<p><b>What we took from this:</b> all {B["app_friction"]["public"]} app-limit posts are store reviews, and none are community stories. "Nobody agreed when or how" is in just {B["no_agreed_terms"]["public"]} posts, but {none["n"]} of {N} slow expenses.</p>',
  "Public shares are averaged across three source groups. One post or person can name several barriers. Two minor barriers are on the engine page.")

slide(f"In our survey, {none['n']} of {N} slow expenses had no clear day to pay, and none of those blamed money",
  '<div class="two"><div>' + T(["Was a day agreed?", "People", "Short of money", "Asking was awkward, or never happened"], [["Yes, a clear date", A["clear date"]["n"], f"{A['clear date']['short_of_money']} of {A['clear date']['n']}", f"{A['clear date']['not_easy_to_ask']} of {A['clear date']['n']}"], ["<b>Vaguely, or not at all</b>", f"<b>{none['n']}</b>", f"<b>{none['short_of_money']} of {none['n']}</b>", f"<b>{none['not_easy_to_ask']} of {none['n']}</b>"]]) +
  f'<h2>Who answered</h2><p>{S["responses"]} people, {S["shared_3m"]} with a shared expense in the last 3 months. Friends on trips, friends eating out, and colleagues. For the most recent expense, 4 were paid within 7 days and 5 took 8 to 30 days.</p><p>5 of {S["shared_3m"]} kept track in chat, 2 from memory, and only 1 in a splitting app.</p></div>'
  '<div><h2>What they told us</h2><blockquote>“They thought they will do it later.”</blockquote><blockquote>“I’ll have to remind them after some time.”</blockquote><blockquote>“Sometimes ended up paying more than other friend.”</blockquote><p>We asked about one real expense, not opinions, and asked for no names or payment details.</p><p><b>Limits:</b> a small sample from personal networks, with no flatmates among recent expenses. It gives direction, not proof.</p></div></div>',
  link("Survey summary", L["site"], "/survey-summary/") + " · " + link("Survey form", L["survey_form"]))

slide("Friends who track in chat see the balance, but never agree on it, so everyone waits",
  '<div class="two"><div><h2>Segment</h2><p>Friend groups on trips or eating out, who track in chat or memory, with shares usually above ₹1,000.</p><h2>Moment</h2><p>Just after the spending ends, before memories fade and “later” sets in.</p><h2>Root cause</h2><p>Nobody confirms the amount or names a day. The person who owes thinks “they’ll ask” or “it’ll even out”. The person who paid finds asking awkward. Both wait.</p><h2>Outcome we want to move</h2><p>Groups with an agreed amount and a pay-by day within 24 hours.</p></div>'
  '<div><h2>Workarounds today</h2><p>Adding it up in WhatsApp, reminding people later, letting it balance out, or just absorbing the cost.</p><h2>Value for users</h2><p>One group decision replaces several private, awkward requests.</p><h2>Value for Splitwise</h2><p>Chat is where these groups already are: 5 of 9 used it, against 1 of 9 for a splitting app. India was also Splitwise’s second-largest source of web traffic, at 13.71%.</p><h2>Research against engine</h2><p><b>Backed up:</b> doubt about amounts, awkward asking. <b>Challenged:</b> app limits as the main issue. <b>New:</b> no agreed day.</p></div></div>',
  'Traffic: Similarweb, December 2024 to February 2025, as reported by <a href="https://www.magzter.com/en/stories/newspaper/Mint-New-Delhi/APPS-TO-DIVVY-UP-BILLS-DO-MORE-THAN-JUST-THAT">Mint</a>.')

slide("Getting the group to agree once beats chasing people one by one",
  T(["Option", "Amount doubt", "No agreed day", "Awkward asking", "Decision"], [
    ["Reminders to people who owe", "No", "No", "Partly", "Not allowed by the brief"],
    ["A due date field on each expense", "No", "Yes", "Partly", "Simple, but the group must first enter everything correctly"],
    ["A dispute button on each expense", "Yes", "No", "No", "Helps after a problem, not before"],
    ["<b>One agreed settlement, made from the chat</b>", "<b>Yes</b>", "<b>Yes</b>", "<b>Yes</b>", "<b>Chosen: it covers all three</b>"]]) +
  '<div class="two"><div><h2>Where AI earns its place</h2><p>It reads “thalassa me Arnav nahi tha” and leaves Arnav out. It spots “1600 or 1800 yaad nahi” and asks. It tells a promise from a payment, and “baad me dekhte hain” from a date.</p></div><div><h2>What a form would miss</h2><p>A form needs someone to retype the trip and resolve every doubt alone. That is the work people put off. AI does the reading. Plain code does the sums, because sums must be right.</p></div></div>',
  "It is not a reminder: one message for the whole group, made once, that a member edits and posts.")

tests = [[f"Person {i + 1}", val(t["who"], f"user test {i + 1}"), val(t["result"], f"user test {i + 1}"), val(t["learned"], f"user test {i + 1}")] for i, t in enumerate(X["user_tests"])]
slide("Same Page turns a messy chat into a settlement that everyone can check",
  '<div class="two wideright"><div><h2>How it works</h2><ul><li>Phone numbers and UPI IDs are hidden in the browser.</li><li>AI returns expenses, payments, assumptions and open questions, each with its source line.</li><li>The user corrects anything and answers what only the group can decide.</li><li>Undecided or guessed amounts stay out of the sums.</li><li>A day must be picked. The message shows how each number was reached.</li></ul>'
  f'<p>{link("Open the MVP", L["site"])}</p></div><img src="mvp.jpg" alt="Same Page showing one question, the ledger and three transfers"></div>' + T(["Tested with", "Group", "What happened", "What we learned"], tests, "tight") + f'<p><b>Next version:</b> {val(X["next_iteration"], "next iteration")}</p>',
  "The screenshot shows sample data.")

slide("Success means more groups close in 7 days, without extra pressure or wrong numbers",
  T(["Type", "Metric", "Definition", "Why it matters"], [
    ["<b>Business</b>", "Settled within 7 days", "Expenses with every share paid or marked paid within 7 days ÷ expenses added", "The company goal. Report new and existing groups separately, since chat imports add expenses"],
    ["<b>Leading</b>", "Agreed within 24 hours", "Ledgers with no open question and a pay-by date ÷ ledgers started", "This is the behaviour we change"],
    ["<b>Leading</b>", "Kept the date", "Groups fully settled by their own date ÷ groups that set one", "Shows if the agreement was real"],
    ["<b>AI quality</b>", "Fields correct", "Payer, amount and sharers matching a hand-checked ledger. Goal: 95%, and 98% for amounts", "One wrong number breaks trust"],
    ["<b>AI quality</b>", "False certainty", "Assumptions shown as facts ÷ all assumptions. Goal: under 2%", "Worse than asking a question"],
    ["<b>Guardrail</b>", "Felt pressured", "People who received a message and say it felt uncomfortable. Stop if it rises", "Protects friendships"],
    ["<b>Guardrail</b>", "Next shared expense", "Groups that add another within 60 days", "Settling should not end the group"]], "tight") ,
  "Test by group, not by person: some groups see Same Page and some don’t. Goals are our proposals, not Splitwise baselines.")

ev = X["model_eval"]; evt = f'Test chats fully right: {ev["groq_right"]} of {ev["groq_total"]} on Groq, {ev["gemini_right"]} of {ev["gemini_total"]} on Gemini' if ev["total"] else val(None, "model eval")
slide("The biggest risk is a confident wrong number, so doubt is always shown",
  T(["Risk", "What we do about it", "How we would know"], [
    ["AI misreads who paid or who shared", f"Shows the source line, does sums in code, and gets a second AI reading when a check fails. {evt}", "Corrections per ledger"],
    ["The message feels like public pressure", "It thanks everyone who paid, never says who is late, and invites a different date", "“Felt pressured” answers"],
    ["The group agrees, then still doesn’t pay", "Compare with a plain due date. If results match, ship the simpler option", "“Kept the date” rate"],
    ["Someone is short of money", "We do not solve this. The message lets anyone name a later day", "Later dates requested"],
    ["Private chats are shared with an AI service", "Hides IDs in the browser, saves nothing on a server, explains where text goes", "People who leave before pasting"],
    ["Our evidence is thin", f"{N} slow expenses and few India stories. Repeat with 30 or more people, including flatmates", "Does the pattern hold?"]]),
  f"The MVP never moves money, holds payment details or contacts anyone. {link('Evidence log', L['site'], '/evidence-log/')}")

css = "".join(f'@font-face{{font-family:"Anek Latin";src:url(../public/fonts/anek-latin-{k}-wght-normal.woff2);font-weight:100 800;unicode-range:{r}}}' for k, r in (("latin-ext", "U+0100-02FF,U+20A0-20C0"), ("latin", "U+0000-00FF,U+2000-206F,U+2190-2193,U+2212"))) + """@page{size:1920px 1080px;margin:0}*{box-sizing:border-box}body{margin:0;font:30px/1.36 "Anek Latin","Helvetica Neue",Arial,sans-serif;color:#171a45;-webkit-print-color-adjust:exact}
section{width:1920px;height:1080px;padding:62px 84px 0;position:relative;overflow:hidden;break-after:page;background:#fff;border-top:26px solid #ffd3da}section:last-child{break-after:auto}
h1{font-weight:800;letter-spacing:-.01em;font-size:56px;line-height:1.12;margin:0 0 30px;max-width:1700px;color:#2532ad}h2{font-size:32px;margin:20px 0 4px;color:#2532ad}h2:first-child{margin-top:0}p{margin:6px 0 12px}ul{margin:8px 0;padding-left:34px}li{margin:8px 0}
table{border-collapse:collapse;width:100%;margin-bottom:22px}th{text-align:left;color:#2532ad;border-bottom:3px solid #2532ad;padding:8px 22px 8px 0}td{border-bottom:1.5px solid #d5d8ee;padding:12px 22px 12px 0;vertical-align:top}.lead td{padding:15px 24px 15px 0;font-size:31px}.lead td:first-child{font-weight:700;width:360px}.tight{font-size:28px;line-height:1.28}.tight td{padding:10px 20px 10px 0}
.two{display:grid;grid-template-columns:1fr 1fr;gap:70px}.wideleft{grid-template-columns:1.45fr 1fr;gap:60px}.wideright{grid-template-columns:1fr 1.02fr;gap:50px}img{width:100%;height:440px;object-fit:cover;object-position:top;border:2px solid #d5d8ee}
.bar{display:grid;grid-template-columns:250px 1fr;position:relative;margin:12px 0;align-items:center;font-size:28px;grid-template-columns:auto;gap:2px}.bar i{display:block;height:26px;background:#2532ad;max-width:560px}.bar b{position:absolute;right:0;bottom:-6px}.s,small{font-size:28px;color:#4a4d74}
.flow{display:grid;grid-template-columns:repeat(6,1fr);gap:18px;margin-bottom:40px}.flow div{background:#ffe6ea;padding:22px 20px;font-size:28px;line-height:1.25}.flow b{display:block;font-size:56px;line-height:1.1;color:#2532ad}
.cmp{display:grid;grid-template-columns:480px 660px 1fr;gap:20px;padding:13px 0;border-bottom:1.5px solid #d5d8ee;align-items:center}.cmp.head{font-weight:700;color:#2532ad;border-bottom:3px solid #2532ad;padding-top:0}.cmp i{display:inline-block;height:26px;margin-right:12px;vertical-align:-3px;min-width:3px}.p{background:#e27f93}.v{background:#2532ad}
blockquote{margin:12px 0;padding:16px 24px;background:#ffe6ea;font-size:33px}.todo{background:#ffd45c;color:#171a45;font-weight:700;padding:0 8px}footer{position:absolute;left:84px;right:84px;bottom:26px;display:flex;justify-content:space-between;gap:40px;font-size:28px;color:#4a4d74}a{color:#2532ad}"""
(D / "deck.html").write_text(f'<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Why shared expenses stay open</title><style>{css}</style><body>{"".join(slides)}</body></html>')
if __name__ == "__main__":
    out = D / "NL_Splitwise.pdf"
    with tempfile.TemporaryDirectory() as t:
        subprocess.run(["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "--headless=new", "--disable-gpu", f"--user-data-dir={t}", "--no-pdf-header-footer", f"--print-to-pdf={out}", (D / "deck.html").as_uri()], check=True, capture_output=True, timeout=60)
    print(len(slides), "slides,", out.stat().st_size // 1024, "KB. Still pending:", "; ".join(dict.fromkeys(missing)) or "nothing")
