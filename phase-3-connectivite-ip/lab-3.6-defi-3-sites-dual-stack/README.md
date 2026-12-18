# Lab 3.6 — 🏆 Défi : réseau 3 sites dual-stack

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 3 h · **Blueprint** révision complète du domaine 3.0 (+ 2.0)

> Mode défi : seuls les **exigences** et le **plan d'adressage** sont donnés. À vous de concevoir la configuration. Chronométrez-vous (objectif < 2 h 30).

## 🗺️ Topologie
```
                              [ISP]  Lo0 8.8.8.8 / 2001:4860:4860::8888
                                │ G0/0/0
                                │ 203.0.113.0/30 · 2001:db8:ffff::/64
                                │ G0/0/1
                              [HQ-R]  (ISR4331, routeur de bordure)
                                │ G0/0/0
                                │ 10.255.255.12/30 · 2001:db8:acad:ff04::/64
                                │ G1/0/24
                          [HQ-CORE 3650]  SVI V10/V20 ── ASW-HQ ── PC-HQ1 (V10), PC-HQ2 (V20)
                     G1/0/1 ╱          ╲ G1/0/2
   10.255.255.0/30 · ff01::╱            ╲ 10.255.255.4/30 · ff02::
                   G0/0/0 ╱              ╲ G0/0/0
                     [BR1-R] ─── S0/1/0 ─── S0/1/0 [BR2-R]
                        │    10.255.255.8/30 · ff03::  │
                  G0/0/1 (ROAS)  (backup série)   G0/0/1 (ROAS)
                    SW-BR1 ─ PC-BR1                 SW-BR2 ─ PC-BR2
```
Équipements : ISP, HQ-R, BR1-R, BR2-R = ISR4331 (BR1/BR2 : ajouter le module **NIM-2T** éteint → rallumer). HQ-CORE = 3650-24PS. Switches d'accès = 2960. Câble série DCE côté BR1 (horloge).

## 📒 Plan d'adressage
| Réseau | IPv4 | IPv6 |
|---|---|---|
| HQ VLAN 10 | 10.10.10.0/24 (GW .1 = HQ-CORE) | 2001:db8:acad:10::/64 (::1) |
| HQ VLAN 20 | 10.10.20.0/24 | 2001:db8:acad:20::/64 |
| BR1 VLAN 10 | 10.20.10.0/24 (GW .1 = BR1-R G0/0/1.10) | 2001:db8:acad:110::/64 |
| BR2 VLAN 10 | 10.30.10.0/24 (GW .1 = BR2-R G0/0/1.10) | 2001:db8:acad:210::/64 |
| HQ-CORE ↔ BR1 | 10.255.255.0/30 (.1 HQ / .2 BR1) | 2001:db8:acad:ff01::/64 (::1 / ::2) |
| HQ-CORE ↔ BR2 | 10.255.255.4/30 (.5 HQ / .6 BR2) | 2001:db8:acad:ff02::/64 (::1 / ::2) |
| BR1 ↔ BR2 (série) | 10.255.255.8/30 (.9 BR1 / .10 BR2) | 2001:db8:acad:ff03::/64 (::1 / ::2) |
| HQ-CORE ↔ HQ-R | 10.255.255.12/30 (.13 CORE / .14 HQ-R) | 2001:db8:acad:ff04::/64 (::1 CORE / ::2 HQ-R) |
| HQ-R ↔ ISP | 203.0.113.0/30 (.1 ISP / .2 HQ-R) | 2001:db8:ffff::/64 (::1 / ::2) |
| Router-IDs | HQ-R 1.1.1.1 · HQ-CORE 2.2.2.2 · BR1 3.3.3.3 · BR2 4.4.4.4 | |

## 📋 Exigences
1. **Couche 2** : VLAN nommés, trunks 802.1Q avec natif 999, ports inutilisés dans VLAN 666 shutdown.
2. **Inter-VLAN** : SVI sur HQ-CORE, ROAS sur BR1-R et BR2-R.
3. **IPv4** : OSPFv2 area 0 sur tous les routeurs internes, liens P2P, `auto-cost reference-bandwidth 10000`, interfaces LAN passives, router-IDs du tableau.
4. Le lien série BR1–BR2 n'est utilisé **qu'en secours** (vérifiez les coûts).
5. HQ-R : route par défaut vers l'ISP propagée dans OSPF. ISP : route statique de retour vers 10.0.0.0/8 (le NAT arrivera en Phase 4).
6. **IPv6** : routage **statique** (OSPFv3 hors programme) ; défaut `::/0` partout vers HQ ; routes flottantes AD 5 via le lien série pour BR1/BR2 ; HQ-CORE connaît chaque LAN d'agence avec une flottante via l'autre agence.
7. Config de base sur tout : hostname, `enable secret`, `service password-encryption`, bannière, descriptions.
8. **Tests à documenter** dans un fichier `rapport-tests.md` : ping/tracert IPv4 et IPv6 entre tous les PC et vers 8.8.8.8 ; coupure HQ-CORE↔BR1 avec preuve de bascule (avant/après `tracert`).

## ✅ Critères de réussite
- [ ] `show ip ospf neighbor` : HQ-CORE a 3 voisins FULL, BR1/BR2 2 voisins.
- [ ] `show ip route` sur BR1 : `O*E2 0.0.0.0/0`, LAN BR2 via HQ-CORE (pas via série).
- [ ] PC-BR1 → 8.8.8.8 et 2001:4860:4860::8888 ✅
- [ ] Lien HQ↔BR1 coupé : PC-BR1 joint toujours HQ et Internet (IPv4 **et** IPv6).

➡️ Une solution complète est dans [`solution/`](solution/) — ne l'ouvrez qu'après avoir terminé !

> 💡 Si `ipv6 unicast-routing` est refusé sur le 3650 dans votre version de PT, vérifiez le template SDM (`show sdm prefer`) ; sinon déplacez le routage IPv6 sur HQ-R.
