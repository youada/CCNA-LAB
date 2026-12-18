# Plan d'adressage — NetCorp

## VLAN HQ
| VLAN | Nom | IPv4 | IPv6 | DSW1 | DSW2 | VIP HSRP | HSRP actif | Pool DHCP |
|---|---|---|---|---|---|---|---|---|
| 10 | USERS | 10.10.10.0/24 | 2001:db8:acad:10::/64 | .2 / ::2 | .3 / ::3 | .1 | DSW1 | .50–.249 |
| 20 | VOICE | 10.10.20.0/24 | — | .2 | .3 | .1 | DSW2 | .50–.249 |
| 30 | SERVERS | 10.10.30.0/24 | 2001:db8:acad:30::/64 | .2 / ::2 | .3 / ::3 | .1 | DSW1 | statique |
| 40 | WIFI-STAFF | 10.10.40.0/24 | — | .2 | .3 | .1 | DSW2 | .50–.249 |
| 41 | WIFI-GUEST | 10.10.41.0/24 | — | .2 | .3 | .1 | DSW2 | .50–.249 |
| 99 | MGMT | 10.10.99.0/24 | — | .2 | .3 | .1 | DSW1 | .50–.99 (LAP) |
| 666 | BLACKHOLE | — | — | | | | | |
| 900 | TRANSIT | 10.255.255.0/29 | 2001:db8:acad:900::/64 | .2 / ::2 | .3 / ::3 | — (HQ-R1 = .1 / ::1) | | |
| 999 | NATIVE | — | — | | | | | |

## Liaisons et autres réseaux
| Réseau | Sous-réseau | Adresses |
|---|---|---|
| HQ-R1 ↔ ISP | 203.0.113.0/30 · 2001:db8:ffff:1::/64 | ISP .1 / ::1 · HQ-R1 .2 / ::2 |
| BR-R1 ↔ ISP | 203.0.113.4/30 | ISP .5 · BR-R1 .6 |
| Internet | 8.8.8.0/24 | ISP .1 · SRV-INTERNET 8.8.8.8 · IPv6 2001:4860:4860::/64 (ISP ::1, SRV ::8888) |
| DMZ | 172.16.0.0/24 | HQ-R1 .1 · SRV-WEB .10 |
| NAT public | 198.51.100.0/24 | SRV-WEB → 198.51.100.10 |
| BR VLAN 110 USERS | 10.20.10.0/24 | BR-R1 .1 · DHCP .50–.249 |
| BR VLAN 199 MGMT | 10.20.99.0/24 | BR-R1 .1 · BR-ASW1 .251 |

## Hôtes statiques
| Hôte | IP | Rôle |
|---|---|---|
| SRV-DNS | 10.10.30.10 | DNS |
| SRV-SYS | 10.10.30.20 | NTP + Syslog + TFTP |
| SRV-AAA | 10.10.30.30 | RADIUS + TACACS+ |
| SRV-FTP | 10.10.30.40 | FTP |
| WLC1 | 10.10.99.10 | management (untagged, natif 99 sur son trunk) |
| PC-ADMIN | 10.10.99.20 | poste d'admin, station SNMP |
| NET-CTRL | 10.10.99.254 | contrôleur SDN |
| HQ-ASW1 / HQ-ASW2 | 10.10.99.251 / .252 | |

## Identifiants OSPF
| Routeur | Router-ID | Priorité VLAN 900 |
|---|---|---|
| HQ-R1 | 1.1.1.1 | 255 (DR) |
| HQ-DSW1 | 2.2.2.2 | 100 (BDR) |
| HQ-DSW2 | 3.3.3.3 | 50 |
