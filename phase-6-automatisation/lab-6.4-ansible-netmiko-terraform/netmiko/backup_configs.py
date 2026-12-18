#!/usr/bin/env python3
"""Sauvegarde parallèle des running-configs via SSH avec Netmiko.

pip install netmiko
python backup_configs.py            (mot de passe demandé de façon interactive)
"""
import getpass
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

from netmiko import ConnectHandler

DEVICES = {
    "R1-EDGE": "10.255.255.1",
    "DSW1": "10.10.99.1",
    "ASW1": "10.10.99.251",
}


def backup(name: str, host: str, username: str, password: str, outdir: Path) -> str:
    params = {"device_type": "cisco_ios", "host": host, "username": username,
              "password": password, "secret": password}
    try:
        with ConnectHandler(**params) as conn:
            conn.enable()
            config = conn.send_command("show running-config")
        (outdir / f"{name}.cfg").write_text(config, encoding="utf-8")
        return f"[OK]     {name} ({host})"
    except Exception as exc:  # noqa: BLE001 - on veut continuer avec les autres équipements
        return f"[ÉCHEC]  {name} ({host}) : {exc}"


def main() -> None:
    username = input("Utilisateur : ")
    password = getpass.getpass("Mot de passe : ")
    outdir = Path("backups") / datetime.now().strftime("%Y-%m-%d_%H%M")
    outdir.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = [pool.submit(backup, n, h, username, password, outdir) for n, h in DEVICES.items()]
        for f in futures:
            print(f.result())
    print(f"Sauvegardes dans {outdir}/")


if __name__ == "__main__":
    main()
