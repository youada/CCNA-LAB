"""Génère topologie*.svg et .png dans chaque dossier de lab : python tools/diagrams/build_png.py"""
import sys
from pathlib import Path

import cairosvg

sys.path.insert(0, str(Path(__file__).parent))
from render import render  # noqa: E402
from topologies import T  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
for lab, topos in T.items():
    out = ROOT / lab / "images"
    out.mkdir(parents=True, exist_ok=True)
    for i, topo in enumerate(topos):
        name = "topologie" + ("" if len(topos) == 1 else "-" + "AB"[i])
        svg = render(topo)
        (out / f"{name}.svg").write_text(svg, encoding="utf-8")
        cairosvg.svg2png(bytestring=svg.encode(), write_to=str(out / f"{name}.png"), output_width=topo["w"] * 2)
        print("✔", lab, name)
