# 🏢 Capstone — Réseau d'entreprise "NetCorp" (HQ + Agence + DMZ)

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🔴 Expert · **Durée** 10 à 15 h · **Couvre** les 6 domaines du blueprint CCNA

> C'est **la pièce maîtresse du portfolio**. Construisez-le entièrement, puis documentez-le (captures, rapport de tests). Objectif final : être capable de le reconstruire **en moins de 4 h** avant l'examen.

## 📜 Cahier des charges
NetCorp (≈ 150 employés) dispose d'un siège (HQ) et d'une agence (BR). Vous êtes l'ingénieur réseau chargé de concevoir, déployer, sécuriser et documenter l'infrastructure.

| # | Exigence |
|---|---|
| E1 | Architecture **2-tiers (collapsed core)** au siège : 2 switches de distribution L3 redondants + switches d'accès double-attachés |
| E2 | Segmentation : USERS, VOICE, SERVERS, WIFI-STAFF, WIFI-GUEST, MGMT, TRANSIT ; ports inutilisés en BLACKHOLE |
| E3 | Couche 2 : trunks 802.1Q (natif 999, DTP désactivé), **Rapid PVST+** aligné sur HSRP, **EtherChannel LACP** entre distributions, PortFast + BPDU Guard, Root Guard |
| E4 | Passerelle redondante **HSRPv2** avec load-sharing et tracking |
| E5 | Routage **OSPFv2** area 0 (segment de transit multi-accès, DR = routeur de bordure), route par défaut propagée |
| E6 | **IPv6 dual-stack** au siège (VLAN USERS, SERVERS, transit, Internet) en routage statique |
| E7 | Services : **DHCP** centralisé + relais, **DNS** interne, **NTP**, **Syslog**, **SNMP**, sauvegardes **TFTP** |
| E8 | Internet : **PAT** pour les utilisateurs, **NAT statique** pour le serveur web de la **DMZ** |
| E9 | Sécurité : SSH v2 uniquement, **AAA TACACS+/RADIUS** avec fallback local, ACL de périmètre / DMZ / invités, port-security, **DHCP snooping**, **DAI**, durcissement complet |
| E10 | Agence reliée par **VPN IPsec site-à-site** ; exemption de NAT |
| E11 | **Wi-Fi** : WLC + 2 LAP, SSID STAFF en **WPA2-Enterprise** (RADIUS), SSID GUEST en WPA2-PSK isolé du réseau interne |
| E12 | **Contrôleur SDN** pour l'inventaire, interrogé via **API REST** (Python) |
| E13 | Documentation : schéma, plan d'adressage, configs, **rapport de tests**, choix de conception |

## 🗺️ Topologie
```
                                   [SRV-INTERNET] 8.8.8.8 (Web/DNS)
                                          │ 8.8.8.0/24
                                        [ISP]
                       203.0.113.0/30 ╱       ╲ 203.0.113.4/30
                                    ╱           ╲
     DMZ 172.16.0.0/24     G0/0/0 ╱               ╲ G0/0/0
 SRV-WEB ─ SW-DMZ ─ G0/0/2 [HQ-R1] ════ IPsec ════ [BR-R1] G0/0/1 (ROAS) ─ BR-ASW1 ─ PC-BR1, PC-BR2
                             │ G0/0/1                     VLAN 110 USERS 10.20.10.0/24
                             │ VLAN 900 TRANSIT 10.255.255.0/29 (OSPF DR/BDR)
                             │ G1/0/24 (access V900)
                       [HQ-DSW1]═══Po1 LACP (G1/0/22-23)═══[HQ-DSW2]
                         │      ╲                       ╱      │
                         │          ╲               ╱          │
                         │              ╲       ╱              │
                         │                  ╳                  │
                         │              ╱       ╲              │
                         │          ╱               ╲          │
                      [HQ-ASW1]                           [HQ-ASW2]
                   PC1 (V10) · IP-PHONE+PC2          PC3 (V10) · PC-ADMIN (V99)

 HQ-DSW1 : G1/0/5 SRV-DNS · G1/0/6 SRV-SYS · G1/0/11 LAP1
 HQ-DSW2 : G1/0/5 SRV-AAA · G1/0/6 SRV-FTP · G1/0/10 WLC1 (trunk) · G1/0/11 LAP2 · G1/0/12 NET-CTRL
```
Liens d'accès : HQ-ASW1 G0/1→DSW1 G1/0/1, G0/2→DSW2 G1/0/1 · HQ-ASW2 G0/1→DSW1 G1/0/2, G0/2→DSW2 G1/0/2.

## 🧾 Inventaire matériel
| Équipement | Modèle PT | Qté |
|---|---|---|
| ISP, HQ-R1, BR-R1 | ISR4331 (licence securityk9 pour HQ-R1/BR-R1) | 3 |
| HQ-DSW1, HQ-DSW2 | 3650-24PS + AC-POWER-SUPPLY | 2 |
| HQ-ASW1, HQ-ASW2, BR-ASW1, SW-DMZ | 2960-24TT | 4 |
| WLC1 | WLC-2504 | 1 |
| LAP1, LAP2 | LAP-PT | 2 |
| NET-CTRL | Network Controller | 1 |
| Serveurs | Server-PT (SRV-DNS, SRV-SYS, SRV-AAA, SRV-FTP, SRV-WEB, SRV-INTERNET) | 6 |
| Clients | PC ×5, IP Phone 7960 ×1, Laptop (WPC300N) ×1, Smartphone ×1 | 8 |

## 📚 Documentation du projet
- [Plan d'adressage complet](docs/plan-adressage.md)
- [Dossier de conception (choix techniques)](docs/dossier-conception.md)
- [Plan de tests / recette](docs/plan-de-tests.md)
- [Configurations](solution/)

## 🏗️ Ordre de construction conseillé
1. Physique : placer, câbler, nommer, alimenter (3650).
2. Config de base + durcissement (baseline Phase 5.1) partout.
3. Couche 2 HQ (VLAN, trunks, Po1, STP).
4. Couche 3 HQ (SVI, HSRP, transit, OSPF), Internet (ISP, défaut).
5. Services (DHCP, DNS, NTP, Syslog, SNMP).
6. NAT/PAT + DMZ.
7. Agence + IPsec.
8. Sécurité L2 et ACL.
9. AAA.
10. Wi-Fi.
11. IPv6.
12. Contrôleur + script API.
13. Recette complète → `rapport-tests.md` + captures dans `images/`.

> Validez **chaque étape** avant de passer à la suivante (commit Git par étape !).
