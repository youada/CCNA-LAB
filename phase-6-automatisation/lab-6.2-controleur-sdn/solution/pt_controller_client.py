#!/usr/bin/env python3
"""Client de l'API REST du Network Controller de Cisco Packet Tracer.

À exécuter sur votre ordinateur (hors Packet Tracer) après avoir activé :
  - Options > Preferences > Miscellaneous > "Enable External Access for Network Controller REST API"
  - Controller > Config > Controller : "Access Enabled" (port 58000 par défaut)

Usage :
  pip install requests
  python pt_controller_client.py --host localhost --port 58000 --user cisco --password 'cisco123!'
"""
import argparse
import csv
import sys

import requests


def get_ticket(base_url: str, username: str, password: str) -> str:
    """POST /api/v1/ticket -> serviceTicket."""
    resp = requests.post(
        f"{base_url}/ticket",
        json={"username": username, "password": password},
        headers={"Content-Type": "application/json"},
        timeout=10,
    )
    resp.raise_for_status()
    return resp.json()["response"]["serviceTicket"]


def api_get(base_url: str, path: str, ticket: str) -> list:
    """GET authentifié (en-tête X-Auth-Token)."""
    resp = requests.get(f"{base_url}/{path}", headers={"X-Auth-Token": ticket}, timeout=10)
    resp.raise_for_status()
    return resp.json().get("response", [])


def main() -> int:
    parser = argparse.ArgumentParser(description="Inventaire via l'API du contrôleur Packet Tracer")
    parser.add_argument("--host", default="localhost")
    parser.add_argument("--port", default=58000, type=int)
    parser.add_argument("--user", default="cisco")
    parser.add_argument("--password", default="cisco123!")
    parser.add_argument("--csv", default="inventaire.csv", help="fichier CSV de sortie")
    args = parser.parse_args()

    base_url = f"http://{args.host}:{args.port}/api/v1"
    try:
        ticket = get_ticket(base_url, args.user, args.password)
    except requests.RequestException as exc:
        print(f"Impossible d'obtenir un ticket : {exc}", file=sys.stderr)
        return 1
    print(f"Ticket obtenu : {ticket}\n")

    devices = api_get(base_url, "network-device", ticket)
    print(f"{'Hostname':<15}{'IP':<18}{'Type':<25}{'Statut'}")
    print("-" * 70)
    for d in devices:
        print(f"{d.get('hostname', ''):<15}{d.get('managementIpAddress', ''):<18}"
              f"{d.get('platformId', d.get('type', '')):<25}{d.get('reachabilityStatus', '')}")

    hosts = api_get(base_url, "host", ticket)
    print(f"\n{len(hosts)} hôte(s) :")
    for h in hosts:
        print(f"  {h.get('hostName', ''):<12} {h.get('hostIp', ''):<16} {h.get('hostMac', '')}"
              f"  -> {h.get('connectedNetworkDeviceIpAddress', '')} {h.get('connectedInterfaceName', '')}")

    with open(args.csv, "w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(["hostname", "management_ip", "platform", "reachability"])
        for d in devices:
            writer.writerow([d.get("hostname"), d.get("managementIpAddress"),
                             d.get("platformId", d.get("type")), d.get("reachabilityStatus")])
    print(f"\nInventaire exporté dans {args.csv}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
