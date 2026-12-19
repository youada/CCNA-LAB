# Lab 2.3 — Routage inter-VLAN : Router-on-a-Stick puis switch L3

![Topologie A](images/topologie-A.png)
![Topologie B](images/topologie-B.png)

> Schéma vectoriel : `images/topologie-A.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 2 h · **Blueprint** 2.1, 3.1

## 🎯 Objectifs
- Partie A : router entre VLAN avec des sous-interfaces 802.1Q (ROAS).
- Partie B : migrer vers un switch multicouche (SVI + `ip routing`) avec un lien routé vers le routeur de bordure.
- Comparer les deux designs (performances, point unique de défaillance).

---
## Partie A — Router-on-a-Stick

```
                 [R1 ISR4331]
                    G0/0/1  (sous-interfaces .10 .20 .30 .99)
                      ║ trunk
                    G0/1
 PC1(V10) Fa0/1 ─ [SW1 2960] ─ Fa0/11 PC2(V20)
                      │ Fa0/21
                   SRV1(V30)
```
| Interface R1 | VLAN | IP |
|---|---|---|
| G0/0/1.10 | 10 USERS | 192.168.10.1/24 |
| G0/0/1.20 | 20 COMPTA | 192.168.20.1/24 |
| G0/0/1.30 | 30 SERVERS | 192.168.30.1/24 |
| G0/0/1.99 | 99 MGMT | 192.168.99.1/24 |
| G0/0/1.999 | 999 NATIVE | `encapsulation dot1Q 999 native` (sans IP) |

Hôtes : PC1 192.168.10.11 · PC2 192.168.20.12 · SRV1 192.168.30.100 · SW1 SVI99 192.168.99.254 (passerelles = .1).

### Tâches A
1. SW1 : VLAN 10/20/30/99/999, ports d'accès, G0/1 en trunk natif 999.
2. R1 : `no shutdown` sur l'interface **physique** G0/0/1 (sans IP).
3. Créez les sous-interfaces avec `encapsulation dot1Q <vlan>` puis l'IP.
4. Testez PC1 → PC2 → SRV1. Faites un `tracert` : quel est le 1er saut ?
5. Mode Simulation : observez la trame qui monte vers R1 avec le tag 10 et redescend avec le tag 20.

### Vérifications A
- `show ip interface brief` : sous-interfaces `up/up`
- `show vlans` (R1) : VLAN, sous-interface, compteurs
- `show ip route` : 4 réseaux `C`

---
## Partie B — Switch L3 (SVI)

```
          [R1] G0/0/0 ── 10.255.255.0/30 ── G1/0/24 [DSW1 3650-24PS] (ip routing)
                                             G1/0/1 ║ trunk
                                              G0/1 [SW1 2960] ── PCs
```
| Équipement | Interface | IP |
|---|---|---|
| R1 | G0/0/0 | 10.255.255.1/30 |
| R1 | Loopback0 | 1.1.1.1/32 (simule Internet) |
| DSW1 | G1/0/24 (`no switchport`) | 10.255.255.2/30 |
| DSW1 | SVI 10 / 20 / 30 / 99 | 192.168.x.1/24 |

### Tâches B
1. Débranchez R1 G0/0/1 de SW1. Ajoutez DSW1 (pensez à l'alimentation AC) ; reliez DSW1 G1/0/1 ↔ SW1 G0/1 (trunk) et DSW1 G1/0/24 ↔ R1 G0/0/0.
2. DSW1 : créez les VLAN, `ip routing`, SVI de chaque VLAN, trunk vers SW1 (`switchport trunk encapsulation dot1q` puis `switchport mode trunk`).
3. Port routé : `no switchport` sur G1/0/24 + IP.
4. Route par défaut sur DSW1 vers R1 ; routes statiques sur R1 vers 192.168.10.0/24, 20, 30, 99 (ou un résumé `192.168.0.0/16`).
5. Tests : PC1 → PC2 (routé localement par DSW1), PC1 → 1.1.1.1.

### Vérifications B
| Commande (DSW1) | Attendu |
|---|---|
| `show ip route` | 4 SVI `C`, `C 10.255.255.0/30`, `S* 0.0.0.0/0` |
| `show interfaces g1/0/24 switchport` | `Switchport: Disabled` |
| `show ip interface brief \| include Vlan` | SVI `up/up` |

> ⚠️ Une SVI n'est `up/up` que si le VLAN existe ET qu'au moins un port actif (accès ou trunk en forwarding) appartient à ce VLAN.

## 🧠 Questions d'examen
1. Avantages du switch L3 par rapport au ROAS ?
2. Quelle commande rend un port de switch 3650 routé ?
3. Que faut-il sur l'interface physique d'un ROAS ?

<details><summary>Réponses</summary>

1. Routage en hardware (ASIC), pas de goulot d'étranglement sur un seul lien, pas de point unique de défaillance si redondance, scalabilité.
2. `no switchport`.
3. `no shutdown` (l'état des sous-interfaces dépend de l'interface physique), pas d'IP en général.
</details>
