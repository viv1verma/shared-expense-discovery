#!/usr/bin/env python3
"""Pick 20 posts for a person to label. Mixed on purpose: common, rare, no-barrier and off-topic posts."""
import json, pathlib, random, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
R = {r["id"]: r for r in map(json.loads, (ROOT / "private/corpus.jsonl").open())}
C = json.loads((ROOT / "private/coded_main.json").read_text()); random.seed(20261229)
pool = lambda f: sorted((x["id"] for x in C.values() if f(x)), key=lambda i: random.random())
social = {"awkward_to_ask", "waiting_to_be_asked", "no_agreed_terms", "assumed_to_balance", "too_small", "cannot_or_wont_pay", "settled_not_recorded"}
picks, plan = [], [(5, lambda x: "app_friction" in x["barriers"]), (5, lambda x: "amount_doubt" in x["barriers"]), (5, lambda x: social & set(x["barriers"])),
                   (2, lambda x: x["relevant"] and not x["barriers"]), (3, lambda x: not x["relevant"] and len(R[x["id"]]["text"]) < 700)]
for n, f in plan: picks += [i for i in pool(f) if i not in picks][:n]
def window(i):
    t, q = R[i]["text"], C[i]["quote"]
    if len(t) <= 480: return t
    m = re.search(r"\W+".join(map(re.escape, re.findall(r"\w+", q)[:4])), t) if q else None
    s = max(0, (m.start() if m else 0) - 220); return ("… " if s else "") + t[s:s + 460] + " …"
random.shuffle(picks)
G = [{"id": i, "source": R[i]["source"], "url": R[i]["url"], "text": window(i), "engine": {"relevant": C[i]["relevant"], "barriers": C[i]["barriers"]}} for i in picks]
(ROOT / "public/data/golden.json").write_text(json.dumps(G, indent=1, ensure_ascii=False)); print(len(G))
