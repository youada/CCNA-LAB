#!/usr/bin/env python3
"""Génère les configurations des switches d'accès à partir d'un YAML (source de vérité) et d'un template Jinja2.

pip install jinja2 pyyaml
python tools/generate_configs.py                     # -> tools/output/<hostname>.txt
python tools/generate_configs.py --data autre.yml --out dossier/
"""
import argparse
from pathlib import Path

import yaml
from jinja2 import Environment, FileSystemLoader, StrictUndefined

HERE = Path(__file__).resolve().parent


def main() -> None:
    parser = argparse.ArgumentParser(description="Générateur de configs Cisco IOS (Jinja2)")
    parser.add_argument("--data", default=HERE / "access_switches.yml", type=Path)
    parser.add_argument("--template", default="access_switch.j2")
    parser.add_argument("--out", default=HERE / "output", type=Path)
    args = parser.parse_args()

    data = yaml.safe_load(args.data.read_text(encoding="utf-8"))
    env = Environment(loader=FileSystemLoader(HERE / "templates"), undefined=StrictUndefined,
                      trim_blocks=False, lstrip_blocks=False)
    template = env.get_template(args.template)
    args.out.mkdir(parents=True, exist_ok=True)
    for sw in data["switches"]:
        config = template.render(sw=sw, d=data["defaults"])
        path = args.out / f"{sw['hostname']}.txt"
        path.write_text(config, encoding="utf-8")
        print(f"✔ {path}")


if __name__ == "__main__":
    main()
