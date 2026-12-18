"""Exercice 2 du lab 6.1 : parcourir un JSON avec Python."""
import json

DATA = """
{
  "devices": [
    {"hostname": "DSW1", "interfaces": [{"name": "Vlan10", "status": "up"}, {"name": "Vlan20", "status": "up"}]},
    {"hostname": "ASW1", "interfaces": [{"name": "Fa0/1", "status": "down"}, {"name": "Fa0/2", "status": "up"}]}
  ]
}
"""

data = json.loads(DATA)
print("devices[1].interfaces[0].status =", data["devices"][1]["interfaces"][0]["status"])

up = 0
for device in data["devices"]:
    for intf in device["interfaces"]:
        print(f'{device["hostname"]:6} {intf["name"]:8} {intf["status"]}')
        if intf["status"] == "up":
            up += 1
print("Total interfaces up :", up)
