# WLC1 — paramètres GUI (récapitulatif)

| Menu | Paramètre | Valeur |
|---|---|---|
| Config (onglet PT) / Controller → Interfaces → management | IP / masque / GW / VLAN | 192.168.99.10 / 255.255.255.0 / 192.168.99.1 / VLAN 0 (untagged) |
| Controller → Interfaces → New | staff | VLAN 40, 192.168.40.10/24, GW 192.168.40.1, port 1, DHCP 192.168.40.1 |
| Controller → Interfaces → New | guest | VLAN 41, 192.168.41.10/24, GW 192.168.41.1, port 1, DHCP 192.168.41.1 |
| WLANs → ID 1 | STAFF / NetCorp-Staff | Enabled, interface staff, WPA2 + AES, PSK `NetCorpWifi2026` |
| WLANs → ID 2 | GUEST / NetCorp-Guest | Enabled, interface guest, WPA2 + AES, PSK `Guest2026!`, QoS Bronze |
| Wireless → All APs | LAP1, LAP2 | statut *Registered*, mode Local |

Clients :
- Laptop1 : PC Wireless → Connect → NetCorp-Staff → WPA2-Personal, clé `NetCorpWifi2026`, DHCP.
- Smartphone1 : Config → Wireless0 → SSID NetCorp-Guest, WPA2-PSK, `Guest2026!`, DHCP.
