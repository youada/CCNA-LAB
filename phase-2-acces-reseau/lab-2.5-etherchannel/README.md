# Lab 2.5 — EtherChannel : LACP, PAgP, statique (L2 et L3)

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 1 h 30 · **Blueprint** 2.4

## 🎯 Objectifs
- Agréger des liens avec LACP (802.3ad), PAgP (Cisco) et en mode statique.
- Configurer un Port-Channel en trunk (L2) et un Port-Channel routé (L3).
- Diagnostiquer les incohérences de paramètres (vitesse, VLAN, mode).

## 🗺️ Topologie
```
               Po1 (LACP, trunk)
   [DSW1] ══════════════════════ [DSW2]        Po10 (L3 statique "on")
  G1/0/23-24                  G1/0/23-24       DSW1 G1/0/21-22 ═══ DSW2 G1/0/21-22
  G1/0/1-2                     G1/0/1-2
     ║ Po2 (LACP)                 ║ Po3 (PAgP)
  Fa0/1-2                       Fa0/3-4
              [ASW1 2960]
              Fa0/10 PC1 (V10)  Fa0/11 PC2 (V20)
```
| Port-Channel | Membres | Protocole | Type |
|---|---|---|---|
| Po1 | DSW1 G1/0/23-24 ↔ DSW2 G1/0/23-24 | LACP active/active | Trunk L2 |
| Po2 | DSW1 G1/0/1-2 ↔ ASW1 Fa0/1-2 | LACP active/passive | Trunk L2 |
| Po3 | DSW2 G1/0/1-2 ↔ ASW1 Fa0/3-4 | PAgP desirable/auto | Trunk L2 |
| Po10 | DSW1 G1/0/21-22 ↔ DSW2 G1/0/21-22 | Statique `on` | **L3** 10.255.255.0/30 |

> Les membres d'un EtherChannel doivent avoir la **même vitesse, le même duplex, le même mode (access/trunk), le même VLAN natif et les mêmes VLAN autorisés**. Ici Po2/Po3 mélangent G1/0/x (1G) côté DSW et Fa0/x (100M) côté ASW : c'est OK car l'exigence porte sur les membres **d'un même côté**.

## 🛠️ Tâches
1. VLAN 10, 20, 99, 999 sur les 3 switches.
2. **Toujours configurer l'EtherChannel AVANT de configurer le trunk sur le port-channel** (ou les ports shutdown pendant la config).
3. Po1 : `channel-group 1 mode active` des deux côtés, puis `interface port-channel 1` → trunk natif 999.
4. Po2 : DSW1 `active`, ASW1 `passive`.
5. Po3 : DSW2 `desirable`, ASW1 `auto`.
6. Po10 L3 : sur DSW1/DSW2 `ip routing` ; membres `no switchport` + `channel-group 10 mode on` ; puis `interface port-channel 10` → IP 10.255.255.1/30 et .2/30.
7. `port-channel load-balance src-dst-ip` sur les switches.
8. **Panne** : passez DSW1 G1/0/1-2 en `channel-group 2 mode passive` (ASW1 est déjà en passive). Le bundle Po2 se forme-t-il ? (passive + passive = non). Rétablissez `active`.
9. Coupez un membre de Po1 : le trafic continue-t-il ? STP voit-il un changement ?

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show etherchannel summary` | `Po1(SU)` LACP, membres `(P)` ; `Po10(RU)` |
| `show etherchannel port-channel` | protocole, membres, âge |
| `show interfaces trunk` | `Po1`, `Po2`, `Po3` en trunk (et non les ports physiques) |
| `show spanning-tree vlan 10` | un seul port `Po1` vu par STP |
| `ping 10.255.255.2` depuis DSW1 | ✅ |

Légende flags : `S` = L2, `R` = L3, `U` = in use, `P` = bundled, `s` = suspended, `I` = stand-alone, `D` = down.

## 🧠 Table de compatibilité
| | LACP active | LACP passive | PAgP desirable | PAgP auto | on |
|---|---|---|---|---|---|
| **LACP active** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **LACP passive** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **PAgP desirable** | ❌ | ❌ | ✅ | ✅ | ❌ |
| **PAgP auto** | ❌ | ❌ | ✅ | ❌ | ❌ |
| **on** | ❌ | ❌ | ❌ | ❌ | ✅ |

## 🧠 Questions d'examen
1. Combien de liens actifs max dans un EtherChannel ? Et LACP au total ?
2. Pourquoi un EtherChannel ne double-t-il pas la vitesse d'un flux unique ?

<details><summary>Réponses</summary>

1. 8 actifs ; LACP peut en négocier jusqu'à 16 (8 actifs + 8 en standby).
2. Le load-balancing est par flux (hash des adresses/ports) : un flux = un seul lien.
</details>
