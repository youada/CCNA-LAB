# Solution 5.6

## DSW1
```
configure terminal
interface GigabitEthernet1/0/11
 description SRV-RADIUS
 switchport mode access
 switchport access vlan 99
 spanning-tree portfast
end
```

## SRV-RADIUS (Services → AAA)
| Client Name | Client IP | Secret | Type |
|---|---|---|---|
| WLC1 | 192.168.99.10 | RadiusKey123 | Radius |

| Username | Password |
|---|---|
| alice | Alice2026! |
| bob | Bob2026! |

## WLC1 (GUI)
- Security → AAA → RADIUS → Authentication → New : 192.168.99.50 / RadiusKey123 / 1812 / Enabled
- WLANs → STAFF (NetCorp-Staff) → Security → Layer 2 : WPA2 Policy, AES, Auth Key Mgmt **802.1X**
- WLANs → STAFF → Security → AAA Servers : Server 1 = 192.168.99.50

## Laptop1
PC Wireless → Profiles → New → NetCorp-Staff → WPA2-Enterprise → Login `alice` / `Alice2026!` → AES → DHCP → Connect.
