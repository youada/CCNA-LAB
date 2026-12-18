# Lab 3.5 — HSRP : redondance de la passerelle par défaut

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡→🟠 · **Durée** 2 h · **Blueprint** 3.5 (+ 2.4, 2.5, 3.4 en révision)

## 🎯 Objectifs
- Fournir une passerelle virtuelle redondante avec HSRPv2.
- Partager la charge : DSW1 actif pour VLAN 10, DSW2 actif pour VLAN 20.
- Aligner le root STP sur le routeur HSRP actif.
- Utiliser `preempt` et le **tracking** d'interface.
- Intégrer OSPF entre la distribution et le routeur de bordure.

## 🗺️ Topologie
```
                         [R1]  Lo0 8.8.8.8/32 (Internet simulé)
                G0/0/0 .1 ╱      ╲ G0/0/1 .5
         10.255.255.0/30 ╱        ╲ 10.255.255.4/30
               G1/0/24 .2╱          ╲G1/0/24 .6
                   [DSW1]══Po1 LACP══[DSW2]
                 G1/0/1  (G1/0/22-23)  G1/0/1
                      ╲                  ╱
                    G0/1 ╲            ╱ G0/2
                           [ASW1 2960]
                       Fa0/1 PC1 (V10)  Fa0/2 PC2 (V20)
```

## 📒 Plan d'adressage
| VLAN | Réseau | DSW1 | DSW2 | **VIP HSRP** | Groupe | Actif |
|---|---|---|---|---|---|---|
| 10 USERS | 10.10.10.0/24 | .2 | .3 | **.1** | 10 | DSW1 (prio 150) |
| 20 COMPTA | 10.10.20.0/24 | .2 | .3 | **.1** | 20 | DSW2 (prio 150) |
| 99 MGMT | 10.10.99.0/24 | .2 | .3 | **.1** | 99 | DSW1 |

PC1 : 10.10.10.10/24 GW **10.10.10.1** · PC2 : 10.10.20.10/24 GW **10.10.20.1** · ASW1 : 10.10.99.251.

## 🛠️ Tâches
1. Couche 2 : VLAN 10/20/99/999, Po1 LACP trunk entre DSW1–DSW2, trunks vers ASW1, Rapid-PVST+.
2. STP : DSW1 root primary VLAN 10,99 / DSW2 root primary VLAN 20 (aligné avec HSRP !).
3. Couche 3 : `ip routing`, ports routés vers R1, SVI.
4. OSPF area 0 entre R1, DSW1, DSW2 (SVI passives). R1 : route par défaut vers Null0 ou Lo0 + `default-information originate` (voir solution).
5. HSRP : `standby version 2`, `standby <g> ip <VIP>`, priorité 150 sur l'actif voulu, `preempt` des deux côtés.
6. Tracking : sur DSW1 VLAN 10, `standby 10 track GigabitEthernet1/0/24 60` → si l'uplink tombe, la priorité passe à 90 < 100 et DSW2 devient actif.
7. Tests :
   - PC1 `tracert 8.8.8.8` → 1er saut 10.10.10.2 (DSW1).
   - `ping -t 8.8.8.8` puis `shutdown` G1/0/24 de DSW1 : basculement, pings perdus ?
   - `no shutdown` : DSW1 reprend-il le rôle actif ? (grâce à `preempt`)
8. Notez la **MAC virtuelle** HSRPv2 : `0000.0C9F.Fxxx` (v1 : `0000.0C07.ACxx`). Vérifiez sur PC1 avec `arp -a`.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show standby brief` (DSW1) | Grp 10 `Active` P 150, Grp 20 `Standby` P 100 |
| `show standby vlan 10` | Virtual MAC, preemption enabled, tracking |
| `show spanning-tree vlan 10` (DSW1) | root bridge |
| `show ip ospf neighbor` (R1) | DSW1 et DSW2 en FULL |
| après shutdown G1/0/24 : `show standby brief` (DSW2) | Grp 10 `Active` |

## 🧠 Comparatif FHRP
| | HSRP | VRRP | GLBP |
|---|---|---|---|
| Standard | Cisco | IEEE / RFC 5798 | Cisco |
| Rôles | Active / Standby | Master / Backup | AVG / AVF |
| Load balancing | par groupe/VLAN | par groupe/VLAN | **natif** (plusieurs AVF) |
| Préemption par défaut | Non | **Oui** | Non |
| Multicast | 224.0.0.2 (v1) / 224.0.0.102 (v2) | 224.0.0.18 | 224.0.0.102 |
| MAC virtuelle | 0000.0C07.ACxx (v1) / 0000.0C9F.Fxxx (v2) | 0000.5E00.01xx | 0007.B400.xxyy |
| Priorité défaut | 100 | 100 | 100 |
