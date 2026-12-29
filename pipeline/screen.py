#!/usr/bin/env python3
"""Rule screen before coding: keep posts that mention both a group and money owed, split or paid back."""
import json, pathlib, re, collections
ROOT = pathlib.Path(__file__).resolve().parent.parent
GROUP = r"friend|room ?mate|flat ?mate|house ?mate|group|trip|travel|colleague|cowork|couple|partner|wife|husband|girlfriend|boyfriend|family|dost|यार|दोस्त"
MONEY = r"\bowe[sd]?\b|pa(y|id|ying) (me |you |us |them |him |her )?back|settl|split|remind|awkward|reimburs|iou|\beven(s|ed)? (it )?out|chas(e|ing)|who paid|balance|expense|udhar|hisaab|hisab"
STRONG = r"\bowe[sd]?\b|pa(y|id|ying) (me |you |us |them |him |her |each other )?back|settl(e|ed|ing)( |-)?up|settle|remind|awkward|reimburs|even(s|ed)? (it )?out|chas(e|ing)|forg[eo]t|never paid|simplif"
R = [json.loads(l) for l in (ROOT / "private/corpus.jsonl").open()]
def keep(r):
    t = r["text"].lower()
    if r["source"] == "article": return False                      # context only, never counted
    if r["source"] in ("app_store", "google_play"):
        return r["product"] not in ("Google Pay", "PhonePe") or bool(re.search(GROUP, t) and re.search(MONEY, t))
    return bool(re.search(GROUP, t) and re.search(STRONG, t) and re.search(r"split|expense|bill|rent|trip|dinner|owe", t))
if __name__ == "__main__":
    k = [r for r in R if keep(r)]
    (ROOT / "private/screened.json").write_text(json.dumps([r["id"] for r in k]))
    print(len(k), "of", len(R), collections.Counter((r["source"], r["region"]) for r in k), sum(len(r["text"]) for r in k) // 4, "tokens")
