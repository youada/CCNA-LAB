#!/usr/bin/env python3
"""Construit un site autonome (un seul fichier HTML) à partir du dépôt : schémas + énoncés + solutions.

pip install markdown
python tools/site/build_site.py      ->  site/index.html (double-cliquez pour l'ouvrir)
"""
import hashlib
import json
import os
import re
import sys
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "diagrams"))
from render import render  # noqa: E402
from topologies import T  # noqa: E402

PHASES = [
    ("phase-1-fondamentaux", "Phase 1 · Fondamentaux"),
    ("phase-2-acces-reseau", "Phase 2 · Accès réseau"),
    ("phase-3-connectivite-ip", "Phase 3 · Connectivité IP"),
    ("phase-4-services-ip", "Phase 4 · Services IP"),
    ("phase-5-securite", "Phase 5 · Sécurité"),
    ("phase-6-automatisation", "Phase 6 · Automatisation"),
    ("phase-7-troubleshooting", "Phase 7 · Troubleshooting"),
]
DOCS = [("docs/conventions.md", "Conventions"), ("docs/cheatsheet-commandes.md", "Cheat-sheet IOS"),
        ("docs/methodologie-troubleshooting.md", "Méthode de dépannage"), ("docs/plan-revision-examen.md", "Plan de révision"),
        ("docs/blueprint-mapping.md", "Blueprint → labs"), ("docs/valoriser-portfolio.md", "CV / GitHub / LinkedIn"),
        ("PROGRESSION.md", "Suivi de progression")]

pages, svgs, path2id = [], {}, {}


def pid(rel):
    rel = rel.strip("/")
    m = re.search(r"lab-(\d+)\.(\d+)", rel)
    if m:
        return f"lab-{m.group(1)}-{m.group(2)}"
    m = re.match(r"phase-(\d)", rel)
    if m and rel.count("/") == 0:
        return f"phase-{m.group(1)}"
    if rel == "phase-4-services-ip/base":
        return "base-services"
    return re.sub(r"[^a-z0-9]+", "-", rel.lower().replace(".md", "")).strip("-") or "accueil"


def md(text):
    text = re.sub(r"<details><summary>(.*?)</summary>(.+?)</details>", r'<details markdown="1"><summary>\1</summary>\n\n\2\n\n</details>', text)
    text = text.replace("<details>", '<details markdown="1">')
    return markdown.markdown(text, extensions=["tables", "fenced_code", "md_in_html", "sane_lists"])


def add(rel_dir, md_file, title, group, topo_key=None):
    path = ROOT / md_file
    text = path.read_text(encoding="utf-8")
    text = re.sub(r"!\[[^\]]*\]\([^)]*images/[^)]+\)\n?", "", text)
    text = re.sub(r"> Schéma vectoriel.*\n?", "", text)  # schémas affichés à part
    keys = []
    for topo in T.get(topo_key or rel_dir, []):
        svg = render(topo)
        k = hashlib.md5(svg.encode()).hexdigest()[:10]
        svgs[k] = svg
        keys.append(k)
    sols = []
    sdir = ROOT / rel_dir / "solution"
    if sdir.is_dir():
        for f in sorted(sdir.iterdir()):
            if f.is_file():
                sols.append({"name": f.name, "text": f.read_text(encoding="utf-8")})
    i = pid(rel_dir if md_file.endswith("README.md") else md_file)
    path2id[str(Path(md_file).parent if md_file.endswith("README.md") else Path(md_file))] = i
    pages.append({"id": i, "title": title, "group": group, "src": md_file, "md": text, "svgs": keys, "sol": sols})


add("", "README.md", "Accueil", "Projet")
add("", "ROADMAP.md", "Roadmap", "Projet")
for rel, label in PHASES:
    add(rel, f"{rel}/README.md", label.split(" · ")[1], label)
    for d in sorted((ROOT / rel).iterdir()):
        if d.is_dir() and (d / "README.md").exists():
            first = (d / "README.md").read_text(encoding="utf-8").splitlines()[0].lstrip("# ").strip()
            add(f"{rel}/{d.name}", f"{rel}/{d.name}/README.md", first, label)
add("capstone-entreprise", "capstone-entreprise/README.md", "Capstone NetCorp", "Capstone")
for f in sorted((ROOT / "capstone-entreprise/docs").iterdir()):
    first = f.read_text(encoding="utf-8").splitlines()[0].lstrip("# ").strip()
    add("capstone-entreprise/docs", f"capstone-entreprise/docs/{f.name}", first, "Capstone")
for f, t in DOCS:
    add("docs", f, t, "Documentation")
# éviter que les docs héritent des solutions d'un dossier
for p in pages:
    if not p["src"].endswith("README.md"):
        p["sol"] = []
        p["svgs"] = []
# ids uniques
seen = {}
for p in pages:
    if p["id"] in seen:
        p["id"] = pid(p["src"])
    seen[p["id"]] = 1
    path2id[str(Path(p["src"]).parent) if p["src"].endswith("README.md") else p["src"]] = p["id"]


def fix_links(html, src):
    base = Path(src).parent

    def rep(m):
        href = m.group(1)
        if href.startswith(("http", "#", "mailto")):
            return m.group(0)
        target = os.path.normpath(base / href.split("#")[0]).replace("\\", "/")
        if target.endswith("/README.md"):
            target = target[:-10]
        for cand in (target, target.rstrip("/")):
            if cand in path2id:
                return f'href="#{path2id[cand]}"'
        parts = target.split("/")
        for n in range(len(parts), 0, -1):  # fichier de solution -> page du lab
            c = "/".join(parts[:n])
            if c in path2id:
                return f'href="#{path2id[c]}"'
        return 'href="#" data-dead="1"'
    return re.sub(r'href="([^"]+)"', rep, html)


for p in pages:
    h = fix_links(md(p.pop("md")), p["src"])
    h = re.sub(r"<h1>.*?</h1>", "", h, count=1, flags=re.S)
    h = re.sub(r'<img [^>]*src="https?://[^"]*"[^>]*>\s*', "", h)
    h = re.sub(r"<p>\s*</p>", "", h)
    p["html"] = h

tpl = (Path(__file__).parent / "template.html").read_text(encoding="utf-8")
data = json.dumps({"pages": pages, "svgs": svgs}, ensure_ascii=False).replace("</", "<\\/")
out = ROOT / "site"
out.mkdir(exist_ok=True)
(out / "index.html").write_text(tpl.replace("/*__DATA__*/null", data), encoding="utf-8")
print(f"{len(pages)} pages, {len(svgs)} schémas -> {out/'index.html'}")
