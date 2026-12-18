# 📐 Conventions du lab

## Nommage des équipements
| Préfixe | Rôle | Exemple |
|---|---|---|
| `R` | Routeur | R1, R2 |
| `SW` / `ASW` | Switch d'accès (2960) | ASW1 |
| `DSW` | Switch de distribution/cœur L3 (3650) | DSW1 |
| `ISP` | Routeur opérateur simulé | ISP |
| `WLC` | Contrôleur sans-fil | WLC1 |
| `SRV-xxx` | Serveur | SRV-DHCP, SRV-AAA |
| `PCx` | Poste client | PC1 |

Capstone : préfixe de site `HQ-` / `BR-` (ex. `HQ-DSW1`, `BR-R1`).

## Mots de passe (lab uniquement !)
| Usage | Valeur |
|---|---|
| `enable secret` | `class` |
| console / vty | `cisco` |
| utilisateur local | `admin` / `Cisco123!` |
| Clé RADIUS/TACACS | `RadiusKey123` |
| PSK WPA2 | `NetCorpWifi2026` |
| PSK IPsec | `VpnKey2026!` |

> ⚠️ Ne jamais réutiliser ces mots de passe en production. Dans le README du dépôt, ils sont publics volontairement.

## Plan d'adressage global (utilisé dans les phases 3 → Capstone)
| Bloc | Usage |
|---|---|
| `10.0.0.0/24` | Loopbacks (/32) : R1 = 10.0.0.1, R2 = 10.0.0.2… |
| `10.10.0.0/16` | Site HQ |
| `10.20.0.0/16` | Site Agence (Branch) |
| `10.255.255.0/24` | Liens point-à-point /30 |
| `172.16.0.0/24` | DMZ |
| `203.0.113.0/24` | "Internet" public (TEST-NET-3) |
| `198.51.100.0/24` | Pool NAT public (TEST-NET-2) |
| `2001:db8:acad::/48` | IPv6 (documentation) |

## VLANs standards
| ID | Nom | Sous-réseau HQ | IPv6 |
|---|---|---|---|
| 10 | USERS | 10.10.10.0/24 | 2001:db8:acad:10::/64 |
| 20 | VOICE | 10.10.20.0/24 | 2001:db8:acad:20::/64 |
| 30 | SERVERS | 10.10.30.0/24 | 2001:db8:acad:30::/64 |
| 40 | WIFI | 10.10.40.0/24 | 2001:db8:acad:40::/64 |
| 99 | MGMT | 10.10.99.0/24 | 2001:db8:acad:99::/64 |
| 666 | BLACKHOLE | — (ports inutilisés) | — |
| 999 | NATIVE | — (natif des trunks, aucun hôte) | — |

## Règles d'adressage dans un sous-réseau
- `.1` : passerelle (ou VIP HSRP)
- `.2` / `.3` : routeurs/switches L3 physiques (si HSRP)
- `.10 – .49` : serveurs / équipements statiques
- `.50 – .250` : pool DHCP
- `.251 – .254` : switches (SVI de management)

## Description des interfaces
Toujours documenter : `description TO-<voisin>-<interface>` (ex. `description TO-DSW1-G1/0/1`).
