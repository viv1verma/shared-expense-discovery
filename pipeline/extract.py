#!/usr/bin/env python3
"""Code every collected post with an LLM (structured output), then check the result in code.

Uses the Claude Code CLI in print mode, so no API key is stored in this project.
Resumable: finished batches are cached in private/batches/.
Usage: python3 pipeline/extract.py [--limit N] [--tag main]
"""
import argparse, concurrent.futures as cf, hashlib, json, pathlib, re, subprocess, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROMPT = (ROOT / "pipeline/prompts/extract.md").read_text()
SCHEMA = json.loads((ROOT / "pipeline/prompts/extract.schema.json").read_text())   # shared with api/code.js

norm = lambda s: re.sub(r"\W+", " ", s.lower()).strip()

def call(batch, tag, model):
    payload = json.dumps([{"id": r["id"], "text": r["text"]} for r in batch], ensure_ascii=False)
    key = hashlib.sha1((tag + model + PROMPT + payload).encode()).hexdigest()[:16]
    f = ROOT / f"private/batches/{key}.json"
    if f.exists(): return json.loads(f.read_text())
    cmd = ["claude", "-p", "--model", model, "--tools", "", "--setting-sources", "", "--strict-mcp-config", "--no-session-persistence",
           "--system-prompt", PROMPT, "--output-format", "json", "--json-schema", json.dumps(SCHEMA)]
    for attempt in range(2):
        p = subprocess.run(cmd, input="Code these records:\n" + payload, capture_output=True, text=True, timeout=400, cwd=tempfile.gettempdir())
        try:
            o = json.loads(p.stdout); res = o["structured_output"]["results"]
        except Exception as e: err = f"{e}: {p.stdout[:300]} {p.stderr[:300]}"; continue
        if {r["id"] for r in res} == {r["id"] for r in batch}:
            f.parent.mkdir(parents=True, exist_ok=True); f.write_text(json.dumps(res, ensure_ascii=False)); return res
        err = "returned ids do not match the input ids"
    raise RuntimeError(err)

def main():
    a = argparse.ArgumentParser(); a.add_argument("--limit", type=int); a.add_argument("--tag", default="main")
    a.add_argument("--model", default="sonnet"); a.add_argument("--ids"); a.add_argument("--workers", type=int, default=6); a = a.parse_args()
    recs = [json.loads(l) for l in (ROOT / "private/corpus.jsonl").open()]
    if a.ids: want = set(json.loads(pathlib.Path(a.ids).read_text())); recs = [r for r in recs if r["id"] in want]
    recs = recs[: a.limit]
    batches, cur, n = [], [], 0
    for r in recs:                                     # at most 24 posts or about 6k tokens a batch
        if cur and (len(cur) == 24 or n + len(r["text"]) > 24000): batches.append(cur); cur, n = [], 0
        cur.append(r); n += len(r["text"])
    if cur: batches.append(cur)
    out, failed = {}, 0
    with cf.ThreadPoolExecutor(a.workers) as ex:
        for f in cf.as_completed([ex.submit(call, b, a.tag, a.model) for b in batches]):
            try: out.update({x["id"]: x for x in f.result()})
            except Exception as e: failed += 1; print("batch failed:", str(e)[:400])
    by = {r["id"]: r for r in recs}; bad = 0
    for i, x in out.items():
        x["quote_ok"] = not x["quote"] or norm(x["quote"]) in norm(by[i]["text"])
        if not x["quote_ok"]: bad += 1; x["quote"] = ""          # an unverifiable quote is dropped, never shown
    (ROOT / f"private/coded_{a.tag}.json").write_text(json.dumps(out, ensure_ascii=False, indent=0))
    print(f"batches {len(batches)} failed {failed} | coded {len(out)} | relevant {sum(x['relevant'] for x in out.values())} | quotes rejected {bad}")

if __name__ == "__main__": main()
