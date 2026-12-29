#!/usr/bin/env python3
"""Collect public posts about shared expenses, from permitted sources only.

Permitted means: the path is not disallowed in robots.txt, or there is an official
public API. No login, no key. Reddit, YouTube comments, Apple's RSS feed and Google
Play's review endpoint are left out for that reason (see public/data/sources.json).

Raw text goes to private/ (git-ignored). Author names are never stored.
Usage: python3 pipeline/collect.py
"""
import concurrent.futures as cf, datetime as dt, gzip, hashlib, html, json, pathlib, os, re, ssl, urllib.parse, urllib.request, urllib.robotparser

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "discovery-research/0.1"
APPLE = {"Splitwise": 458023433, "Splitkaro": 1573115695, "Tricount": 349866256, "Settle Up": 737534985, "Splid": 991473495}
PLAY = {"Splitwise": "com.Splitwise.SplitwiseMobile", "Tricount": "com.tribab.tricount.android", "Settle Up": "cz.destil.settleup",
        "Google Pay": "com.google.android.apps.nbu.paisa.user", "PhonePe": "com.phonepe.app"}
HN = ["splitwise", "splitting expenses friends", "roommates owe money", "friends pay back venmo awkward"]
SE = [("interpersonal", q) for q in ("friend owes money", "ask friend pay back", "roommate bills pay", "split bill friends", "group trip money")] + \
     [("money", q) for q in ("roommate expenses split", "splitting bills friends", "splitwise")] + [("travel", "split expenses group")]

CTX = ssl.create_default_context(cafile="/etc/ssl/cert.pem" if os.path.exists("/etc/ssl/cert.pem") else None)
APIS = ("hn.algolia.com", "api.stackexchange.com")  # official public APIs: robots.txt does not govern them
_robots = {}

def allowed(url):
    p = urllib.parse.urlsplit(url)
    if p.netloc in APIS: return True
    if p.netloc not in _robots:
        rp = urllib.robotparser.RobotFileParser()
        rp.parse(_open(f"{p.scheme}://{p.netloc}/robots.txt").splitlines())
        _robots[p.netloc] = rp
    return _robots[p.netloc].can_fetch(UA, url)

def get(url):
    if not allowed(url): raise PermissionError("robots.txt disallows this path")
    return _open(url)

def _open(url):
    r = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
    with urllib.request.urlopen(r, timeout=25, context=CTX) as f:
        b = f.read()
        return (gzip.decompress(b) if f.headers.get("Content-Encoding") == "gzip" else b).decode("utf-8", "replace")

def clean(s):
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    s = re.sub(r"\S+@\S+\.\S+", "[email]", s)
    s = re.sub(r"\+?\d[\d\s-]{8,}\d", "[number]", s)
    return re.sub(r"\s+", " ", s).strip()

def rec(source, sid, url, date, product, region, text, rating=None):
    return dict(id=f"{source}:{sid}", source=source, url=url, date=date, product=product, region=region, rating=rating, text=clean(text))

def apple(app, i, cc):
    url = f"https://apps.apple.com/{cc}/app/id{i}?see-all=reviews"
    t, out, seen = get(url), [], set()
    dec = json.JSONDecoder()
    for m in re.finditer(r'\{"\$kind":"Review"', t):
        try: r, _ = dec.raw_decode(t[m.start():])
        except ValueError: continue
        if r.get("id") in seen: continue
        seen.add(r["id"])
        out.append(rec("app_store", r["id"], url, str(r.get("date", ""))[:10], app, "IN" if cc == "in" else "other",
                       f'{r.get("title","")}. {r.get("contents","")}', r.get("rating")))
    return out

def play(app, pkg, hl, gl):
    url = f"https://play.google.com/store/apps/details?id={pkg}&hl={hl}&gl={gl}"
    t, out = get(url), []
    dec = json.JSONDecoder()
    for m in re.finditer(r'\["[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",\["', t):
        try: r, _ = dec.raw_decode(t[m.start():])
        except ValueError: continue
        if len(r) > 5 and isinstance(r[4], str) and isinstance(r[5], list):
            d = dt.datetime.fromtimestamp(r[5][0], dt.timezone.utc).date().isoformat()
            out.append(rec("google_play", r[0], url, d, app, "IN" if gl == "IN" else "other", r[4], r[2]))
    return out

def hn(q):
    u = "https://hn.algolia.com/api/v1/search?" + urllib.parse.urlencode({"query": q, "tags": "comment", "hitsPerPage": 200})
    return [rec("hacker_news", h["objectID"], f'https://news.ycombinator.com/item?id={h["objectID"]}', h["created_at"][:10],
                "Splitwise" if "splitwise" in h["comment_text"].lower() else None, "other", h["comment_text"])
            for h in json.loads(get(u))["hits"] if h.get("comment_text")]

def se(site, q):
    u = "https://api.stackexchange.com/2.3/search/advanced?" + urllib.parse.urlencode(
        {"q": q, "site": site, "pagesize": 40, "sort": "relevance", "order": "desc", "filter": "withbody"})
    return [rec("stack_exchange", f'{site}-{x["question_id"]}', x["link"], dt.datetime.fromtimestamp(x["creation_date"], dt.timezone.utc).date().isoformat(),
                None, "other", x["title"] + ". " + x["body"]) for x in json.loads(get(u))["items"]]

ARTICLES = ["https://www.harpersbazaar.in/culture/story/why-is-going-50-50-with-friends-awkward-1378559-2026-04-20",
            "https://yourstory.com/2015/11/app-fridays-knodues/",
            "https://tricount.com/blog/how-do-you-split-travel-expenses-with-friends-in-india-goa-manali-jaipur"]

def article(url):
    t = re.sub(r"(?s)<(script|style|nav|footer|header).*?</\1>", " ", get(url))
    body = " ".join(clean(x) for x in re.findall(r"(?s)<p[^>]*>(.*?)</p>", t))
    return [rec("article", hashlib.sha1(url.encode()).hexdigest()[:10], url, "", None, "IN", body)] if len(body) > 300 else []

def main():
    jobs = [("article", article, (u,)) for u in ARTICLES]
    jobs += [("app_store", apple, (a, i, "in")) for a, i in APPLE.items()]
    jobs += [("app_store", apple, ("Splitwise", APPLE["Splitwise"], c)) for c in ("us", "gb", "sg", "ae")]
    jobs += [("google_play", play, (a, p, h, "IN")) for a, p in PLAY.items() for h in ("en", "en_GB", "hi")]
    jobs += [("google_play", play, ("Splitwise", PLAY["Splitwise"], "en", g)) for g in ("US", "GB", "SG")]
    jobs += [("hacker_news", hn, (q,)) for q in HN] + [("stack_exchange", se, a) for a in SE]
    raw, log = [], []
    with cf.ThreadPoolExecutor(6) as ex:
        fut = {ex.submit(f, *a): (s, a) for s, f, a in jobs}
        for f in cf.as_completed(fut):
            s, a = fut[f]
            try: r = f.result(); raw += r; log.append({"source": s, "query": list(map(str, a)), "fetched": len(r)})
            except Exception as e: log.append({"source": s, "query": list(map(str, a)), "fetched": 0, "error": str(e)[:120]})
    raw.sort(key=lambda r: (r["region"] != "IN", r["id"]))  # keep the India copy when a review appears twice
    ids, hashes, out = set(), set(), []
    for r in raw:
        h = hashlib.sha1(re.sub(r"\W+", "", r["text"].lower()).encode()).hexdigest()
        if r["id"] in ids or h in hashes or len(r["text"]) < 25: continue
        ids.add(r["id"]); hashes.add(h); r["text"] = r["text"][:2500 if r["source"] != "article" else 6000]; out.append(r)
    (ROOT / "private").mkdir(exist_ok=True)
    (ROOT / "private/corpus.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in out))
    log.sort(key=lambda x: (x["source"], x["query"]))
    (ROOT / "public/data/collection_log.json").write_text(json.dumps({"collected_at": dt.datetime.now().isoformat(timespec="seconds"),
        "fetched": len(raw), "after_dedupe": len(out), "runs": log}, indent=1))
    from collections import Counter
    print("fetched", len(raw), "kept", len(out), Counter((r["source"], r["region"]) for r in out))
    for x in log:
        if x.get("error") or not x["fetched"]: print("EMPTY/ERR", x)

if __name__ == "__main__": main()
