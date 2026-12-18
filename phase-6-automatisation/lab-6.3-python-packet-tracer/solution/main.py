# Lab 6.3 - à coller dans PC-ADMIN > Programming > NETCORP-API > main.py
import requests
import json

BASE = "http://10.10.99.254/api/v1"

# 1) Ticket
body = {"username": "cisco", "password": "cisco123!"}
r = requests.post(BASE + "/ticket", json.dumps(body), headers={"Content-Type": "application/json"})
ticket = r.json()["response"]["serviceTicket"]
print("Ticket :", ticket)
headers = {"X-Auth-Token": ticket}

# 2) Equipements
devices = requests.get(BASE + "/network-device", headers=headers).json()["response"]
print("\n%-12s %-16s %-20s %s" % ("HOSTNAME", "IP", "TYPE", "STATUT"))
by_type = {}
for d in devices:
    print("%-12s %-16s %-20s %s" % (d["hostname"], d["managementIpAddress"],
                                    d.get("platformId", ""), d.get("reachabilityStatus", "")))
    t = d.get("platformId", "inconnu")
    by_type[t] = by_type.get(t, 0) + 1

# 3) Hotes
hosts = requests.get(BASE + "/host", headers=headers).json()["response"]
print("\nHOTES :")
for h in hosts:
    print("  %-10s %-15s -> %s %s" % (h.get("hostName", ""), h.get("hostIp", ""),
                                     h.get("connectedNetworkDeviceIpAddress", ""),
                                     h.get("connectedInterfaceName", "")))

# 4) Audit
print("\nAUDIT :")
for d in devices:
    if d.get("reachabilityStatus") != "Reachable":
        print("[ALERTE]", d["hostname"], "est", d.get("reachabilityStatus"))
for t in by_type:
    print("  %s : %d" % (t, by_type[t]))
