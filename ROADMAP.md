# 🗺️ ROADMAP — CCNA 200-301 Home Lab

Durée indicative : **10 à 12 semaines** à raison de 8–10 h/semaine.

```
Phase 1 ──► Phase 2 ──► Phase 3 ──► Phase 4 ──► Phase 5 ──► Phase 6 ──► Phase 7 ──► CAPSTONE
Fondam.     Accès        Routage     Services    Sécurité    Automat.    Dépannage   NetCorp
 S1-S2      S3-S4        S5-S6       S7          S8          S9          S10         S11-S12
```

## Phase 1 — Fondamentaux réseau 🟢 (Domaine 1.0)
| Lab | Titre | Compétences |
|---|---|---|
| 1.1 | Premier réseau & câblage | Types de câbles (droit/croisé/console/fibre), PC↔switch↔routeur, modèle OSI/TCP-IP, simulation de paquets |
| 1.2 | Navigation IOS & configuration de base | Modes IOS, hostname, mots de passe, bannière, sauvegarde, `show` essentiels |
| 1.3 | Adressage IPv4 & subnetting (VLSM) | Calcul de sous-réseaux, VLSM, adresses privées, passerelle |
| 1.4 | IPv6 : adressage et configuration | GUA, LLA, EUI-64, SLAAC, types d'adresses, `ping ipv6` |
| 1.5 | ARP, MAC, TCP/UDP en mode Simulation | Table MAC, ARP, 3-way handshake, ports, DNS/HTTP vus au niveau paquet |

## Phase 2 — Accès réseau 🟢→🟡 (Domaine 2.0)
| Lab | Titre | Compétences |
|---|---|---|
| 2.1 | VLAN & ports d'accès | Création VLAN, assignation, VLAN voix |
| 2.2 | Trunks 802.1Q & DTP | Trunk, VLAN natif, allowed VLANs, désactivation DTP |
| 2.3 | Routage inter-VLAN (ROAS + SVI L3) | Router-on-a-stick, switch L3, `ip routing` |
| 2.4 | Spanning Tree (Rapid PVST+) | Root bridge, coûts, rôles/états, PortFast, BPDU Guard, Root Guard |
| 2.5 | EtherChannel (LACP / PAgP / statique) | Agrégation L2 et L3, load-balancing |
| 2.6 | CDP & LLDP – découverte de topologie | Documentation d'un réseau inconnu |
| 2.7 | Sans-fil : WLC + LAP | Architecture WLAN, WLC GUI, WPA2-PSK, interfaces dynamiques |

## Phase 3 — Connectivité IP 🟡 (Domaine 3.0)
| Lab | Titre | Compétences |
|---|---|---|
| 3.1 | Table de routage & routage statique IPv4 | Lecture de table, AD, métrique, longest-match, route par défaut, flottante |
| 3.2 | Routage statique IPv6 | Routes récursives, directement connectées, next-hop LLA |
| 3.3 | OSPFv2 point-à-point (single area) | Router-ID, réseaux, passive-interface, voisins, coûts |
| 3.4 | OSPFv2 multi-accès (DR/BDR) | Élection DR/BDR, priorité, timers, `default-information originate` |
| 3.5 | HSRP – redondance de passerelle | Active/Standby, preempt, priorité, tracking |
| 3.6 | Défi routage : réseau 3 sites | Intégration statique + OSPF + IPv6 dual-stack |

## Phase 4 — Services IP 🟡→🟠 (Domaine 4.0)
| Lab | Titre | Compétences |
|---|---|---|
| 4.1 | DHCP serveur IOS + relais | Pools, exclusions, `ip helper-address`, client DHCP |
| 4.2 | NAT statique, dynamique, PAT | Inside/outside, overload, traductions |
| 4.3 | NTP, DNS, Syslog | Synchronisation, résolution de noms, journalisation centralisée |
| 4.4 | SNMP & administration | Communautés, serveur de supervision |
| 4.5 | SSH, TFTP/FTP : gestion des configurations et IOS | Accès distant sécurisé, sauvegarde/restauration |
| 4.6 | QoS – concepts et marquage | Classification, DSCP, PHB, file d'attente (concepts + lab) |

## Phase 5 — Sécurité 🟠 (Domaine 5.0)
| Lab | Titre | Compétences |
|---|---|---|
| 5.1 | Hardening des équipements | `enable secret`, `service password-encryption`, `login block-for`, utilisateurs locaux, SSH-only |
| 5.2 | ACL standard & étendues (numérotées/nommées) | Placement, wildcard, filtrage de services |
| 5.3 | Sécurité de couche 2 | Port-security, DHCP snooping, DAI, VLAN inutilisés |
| 5.4 | AAA avec RADIUS/TACACS+ | Serveur AAA, authentification centralisée, fallback local |
| 5.5 | VPN site-à-site IPsec | Crypto map, ISAKMP, tunnel GRE (concepts) |
| 5.6 | WLAN sécurisé WPA2-Enterprise | WLC + RADIUS, WPA2/WPA3 concepts |

## Phase 6 — Automatisation & programmabilité 🟠 (Domaine 6.0)
| Lab | Titre | Compétences |
|---|---|---|
| 6.1 | JSON & API REST | Structure JSON, méthodes HTTP, codes de retour, CRUD |
| 6.2 | Contrôleur SDN Packet Tracer (Network Controller) | Découverte, API REST du contrôleur, Postman-like |
| 6.3 | Python & programmation dans Packet Tracer | Scripts Python dans PT, appels REST au contrôleur |
| 6.4 | Gestion de configuration : Ansible / Terraform / Netmiko | Playbooks, inventaire, idempotence (hors PT, exemples fournis) |

## Phase 7 — Troubleshooting 🔴
| Lab | Titre | Contenu |
|---|---|---|
| 7.1 | Pannes couche 1–2 | 5 tickets : câble, duplex, VLAN, trunk, STP |
| 7.2 | Pannes couche 3 | 5 tickets : masque, passerelle, OSPF, route, HSRP |
| 7.3 | Pannes services & sécurité | 5 tickets : DHCP, NAT, ACL, port-security, DNS |

## Capstone — NetCorp 🔴
Réseau d'entreprise **HQ + Agence + DMZ + Internet** : VLAN, EtherChannel, Rapid-PVST+, switches L3, HSRP, OSPF multi-zones *(bonus)*, DHCP, NAT/PAT, ACL, sécurité L2, SSH, AAA, NTP/Syslog/SNMP, WLAN WPA2, IPv6 dual-stack, VPN IPsec, contrôleur SDN. Livrables : schéma, plan d'adressage, configs, rapport de tests.
