#!/usr/bin/env python3
"""Turn coded posts and the survey into counts. Every number on the site and in the deck comes from here.

Writes public/data/findings.json and evidence.json. Only totals, codes, links and short quotes leave private/.
"""
import collections, csv, json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
J = lambda p: json.loads((ROOT / p).read_text())
R = {r["id"]: r for r in map(json.loads, (ROOT / "private/corpus.jsonl").open())}
coded, log, screened = J("private/coded_main.json"), J("public/data/collection_log.json"), J("private/screened.json")
fam = lambda r: "Community posts" if r["source"] in ("hacker_news", "stack_exchange") else "Store reviews, India" if r["region"] == "IN" else "Store reviews, other"
FAMS = ["Store reviews, India", "Store reviews, other", "Community posts"]
rel = [x for x in coded.values() if x["relevant"]]
use = [x for x in rel if x["kind"] != "promo"]                      # people selling a tool are never counted
B = {"app_friction": "App limits, paywall or bugs", "amount_doubt": "Unsure the amount is right", "cannot_or_wont_pay": "Can't or won't pay",
     "awkward_to_ask": "Awkward to ask", "waiting_to_be_asked": "Waiting to be asked", "settled_not_recorded": "Paid but not recorded, or the reverse",
     "no_agreed_terms": "Nobody agreed when or how", "payment_friction": "The transfer itself", "assumed_to_balance": "Assumed it balances out", "too_small": "Too small to raise"}
S = [r for r in csv.DictReader((ROOT / "private/survey.csv").open())]
slow = [r for r in S if r["had_slow"] == "Yes"]
why = {"amount_doubt": "Not sure the amount", "cannot_or_wont_pay": "Short of money", "waiting_to_be_asked": "Waiting to be asked", "assumed_to_balance": "Thought it would balance", "too_small": "too small"}
sv = {k: sum(v in r["reasons"] for r in slow) for k, v in why.items()}
sv["awkward_to_ask"] = sum(r["asked"] in ("awkward", "not_asked") for r in slow)
sv["no_agreed_terms"] = sum(r["agreed_when"] != "clear" for r in slow)
rows = []
for k, label in B.items():
    by = {f: sum(k in x["barriers"] and fam(R[x["id"]]) == f for x in use) for f in FAMS}
    den = {f: sum(bool(x["barriers"]) and fam(R[x["id"]]) == f for x in use) for f in FAMS}
    rows.append({"key": k, "label": label, "public": sum(by.values()), "by_source": by, "raw_share": round(100 * sum(by.values()) / sum(den.values())),
                 "even_share": round(100 * sum(by[f] / den[f] for f in FAMS) / 3), "survey": sv.get(k)})
rows.sort(key=lambda r: -r["public"])
quick = [x for x in use if x["enabler"] != "none"]
F = {"collected_at": log["collected_at"], "funnel": {"fetched": log["fetched"], "unique": log["after_dedupe"], "passed_screen": len(screened), "relevant": len(rel), "promo_removed": len(rel) - len(use), "used": len(use)},
     "used_by_source": dict(collections.Counter(fam(R[x["id"]]) for x in use)), "unique_by_source": dict(collections.Counter(("Articles (context only)" if r["source"] == "article" else fam(r)) for r in R.values())),
     "with_barrier": sum(bool(x["barriers"]) for x in use), "barrier_by_source": {f: sum(bool(x["barriers"]) and fam(R[x["id"]]) == f for x in use) for f in FAMS},
     "group": dict(collections.Counter(x["group_type"] for x in use)), "speed": dict(collections.Counter(x["speed"] for x in use)), "enabler": dict(collections.Counter(x["enabler"] for x in quick)),
     "how": dict(collections.Counter(x["settled_how"] for x in use)), "barriers": rows,
     "survey": {"responses": len(S), "shared_3m": sum(r["shared_3m"] == "Yes" for r in S), "described_slow": len(slow),
                "recent_time": dict(collections.Counter(r["recent_time"] for r in S if r["recent_time"])), "tracked_by": dict(collections.Counter(r["tracked_by"] for r in S if r["tracked_by"])),
                "tracked_by_over_7": dict(collections.Counter(r["tracked_by"] for r in S if r["recent_time"] == "8 to 30 days")),
                "slow_by_agreement": {a: {"n": sum(r["agreed_when"] in g for r in slow), "short_of_money": sum(r["agreed_when"] in g and "Short of money" in r["reasons"] for r in slow),
                    "not_easy_to_ask": sum(r["agreed_when"] in g and r["asked"] != "easily" for r in slow)} for a, g in (("clear date", ["clear"]), ("vague or none", ["vague", "none"]))}}}
(ROOT / "public/data/findings.json").write_text(json.dumps(F, indent=1, ensure_ascii=False))
ev = [{**{k: x[k] for k in ("id", "kind", "group_type", "role", "speed", "settled_how", "barriers", "enabler", "quote", "confidence")}, "source": R[x["id"]]["source"], "region": R[x["id"]]["region"],
       "product": R[x["id"]]["product"], "date": R[x["id"]]["date"], "url": R[x["id"]]["url"]} for x in rel]
ev.sort(key=lambda e: (not e["barriers"], e["kind"] != "firsthand", e["id"]))
(ROOT / "public/data/evidence.json").write_text("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in ev) + "\n]\n")
if __name__ == "__main__":
    print(json.dumps({k: v for k, v in F.items() if k != "barriers"}, indent=0, ensure_ascii=False))
    for r in rows: print(f'{r["label"]:40} public {r["public"]:3} {list(r["by_source"].values())} raw {r["raw_share"]}% even {r["even_share"]}% survey {r["survey"]}')
