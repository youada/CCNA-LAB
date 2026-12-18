# Phase 3 — Connectivité IP 🟡

Domaine CCNA **3.0 IP Connectivity (25 %)** — le domaine le plus lourd de l'examen.

| Lab | Titre | Durée |
|---|---|---|
| [3.1](lab-3.1-routage-statique-ipv4/) | Table de routage & routage statique IPv4 | 2 h |
| [3.2](lab-3.2-routage-statique-ipv6/) | Routage statique IPv6 | 1 h 30 |
| [3.3](lab-3.3-ospf-point-a-point/) | OSPFv2 single-area point-à-point | 2 h |
| [3.4](lab-3.4-ospf-multi-acces-dr-bdr/) | OSPFv2 multi-accès : élection DR/BDR | 1 h 30 |
| [3.5](lab-3.5-hsrp/) | HSRP : redondance de passerelle | 2 h |
| [3.6](lab-3.6-defi-3-sites-dual-stack/) | 🏆 Défi : 3 sites dual-stack | 3 h |

## Topologie "Triangle" commune aux labs 3.1 → 3.3
```
                    [ISP]  Lo0 8.8.8.8/32 (Internet)
                      │ G0/0/0 .1
                      │ 203.0.113.0/30
                      │ G0/0/2 .2
                    [R1]  Lo1 10.1.0.1/24 (LAN R1 simulé)
            G0/0/0 .1 ╱    ╲ G0/0/1 .5
      10.255.255.0/30╱      ╲10.255.255.4/30
            G0/0/0 .2╱        ╲G0/0/0 .6
                 [R2]──────────[R3]
           G0/0/1 .9  10.255.255.8/30  G0/0/1 .10
              G0/0/2                   G0/0/2
          SW2 ─ PC2                   SW3 ─ PC3
      10.2.0.0/24                 10.3.0.0/24
```
Construisez-la **une fois**, sauvegardez `triangle-base.pkt` (interfaces IP seulement), et repartez de ce fichier pour 3.1, 3.2 et 3.3.

| Équipement | Interface | IPv4 | IPv6 | LLA |
|---|---|---|---|---|
| ISP | G0/0/0 | 203.0.113.1/30 | 2001:db8:ffff::1/64 | fe80::99 |
| ISP | Lo0 | 8.8.8.8/32 | 2001:4860:4860::8888/128 | — |
| R1 | G0/0/2 | 203.0.113.2/30 | 2001:db8:ffff::2/64 | fe80::1 |
| R1 | G0/0/0 | 10.255.255.1/30 | 2001:db8:acad:12::1/64 | fe80::1 |
| R1 | G0/0/1 | 10.255.255.5/30 | 2001:db8:acad:13::1/64 | fe80::1 |
| R1 | Lo1 | 10.1.0.1/24 | 2001:db8:acad:1::1/64 | fe80::1 |
| R2 | G0/0/0 | 10.255.255.2/30 | 2001:db8:acad:12::2/64 | fe80::2 |
| R2 | G0/0/1 | 10.255.255.9/30 | 2001:db8:acad:23::2/64 | fe80::2 |
| R2 | G0/0/2 | 10.2.0.1/24 | 2001:db8:acad:2::1/64 | fe80::2 |
| R3 | G0/0/0 | 10.255.255.6/30 | 2001:db8:acad:13::3/64 | fe80::3 |
| R3 | G0/0/1 | 10.255.255.10/30 | 2001:db8:acad:23::3/64 | fe80::3 |
| R3 | G0/0/2 | 10.3.0.1/24 | 2001:db8:acad:3::1/64 | fe80::3 |
| PC2 | Fa0 | 10.2.0.10/24 GW .1 | 2001:db8:acad:2::10/64 GW fe80::2 | |
| PC3 | Fa0 | 10.3.0.10/24 GW .1 | 2001:db8:acad:3::10/64 GW fe80::3 | |

Tous les routeurs : ISR4331. SW2/SW3 : 2960. Câbles droits.
