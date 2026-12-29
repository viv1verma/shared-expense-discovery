#!/usr/bin/env python3
"""Turn research/*.md into pages on the site, so shared links do not reveal who wrote them."""
import html, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s); s = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", s)
    return re.sub(r"\[([^\]]+)\]\((https://[^)\s]+)\)", r'<a href="\2">\1</a>', s)
def md(t):
    out, L, i = [], t.strip().split("\n"), 0
    while i < len(L):
        l = L[i]
        if m := re.match(r"(#+) (.+)", l): out.append(f"<h{len(m[1])}>{inline(m[2])}</h{len(m[1])}>")
        elif l.startswith("|"):
            rows = []
            while i < len(L) and L[i].startswith("|"): rows.append([c.strip() for c in L[i].strip("|").split("|")]); i += 1
            out.append('<div class="scroll"><table>' + "".join("<tr>" + "".join(f"<{'td' if k else 'th'}>{inline(c)}</{'td' if k else 'th'}>" for c in r) + "</tr>" for k, r in enumerate(rows) if k != 1) + "</table></div>"); continue
        elif m := re.match(r"(\d+\.|-) ", l):
            tag, pat = ("ul", r"- ") if m[1] == "-" else ("ol", r"\d+\. "); items = []
            while i < len(L) and re.match(pat, L[i]): items.append(f"<li>{inline(re.sub(pat, '', L[i], count=1))}</li>"); i += 1
            out.append(f"<{tag}>{''.join(items)}</{tag}>"); continue
        elif l.strip(): out.append(f"<p>{inline(l)}</p>")
        i += 1
    return "\n".join(out)
for name in ("evidence-log", "survey-summary"):
    t = (ROOT / f"research/{name}.md").read_text(); d = ROOT / f"public/{name}"; d.mkdir(exist_ok=True)
    (d / "index.html").write_text(f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{html.escape(t.split(chr(10))[0].strip("# "))}</title>
<link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/engine/engine.css"></head><body><header class="top"><div class="wrap"><div class="bar"><b>Research</b><a href="/">Same Page</a><a href="/engine/">Discovery engine</a><a href="/evidence-log/">Evidence log</a><a href="/survey-summary/">Survey</a></div></div></header>
<main class="wrap">{md(t)}</main><footer><div class="wrap">A student research project. Not affiliated with Splitwise.</div></footer></body></html>
''')
