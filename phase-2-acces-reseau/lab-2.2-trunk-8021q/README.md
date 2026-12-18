# Lab 2.2 — Trunks 802.1Q, VLAN natif et DTP

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟢 · **Durée** 1 h · **Blueprint** 2.2

## 🎯 Objectifs
- Étendre des VLAN sur plusieurs switches avec des trunks 802.1Q.
- Changer le VLAN natif et restreindre les VLAN autorisés.
- Comprendre et désactiver DTP.
- Diagnostiquer un *native VLAN mismatch*.

## 🗺️ Topologie
```
PC1(V10) PC3(V20)              PC2(V10) PC4(V20)
   Fa0/1  Fa0/11                 Fa0/1  Fa0/11
     [SW1] G0/1 ═══ trunk ═══ G0/1 [SW2] G0/2 ═══ trunk ═══ G0/1 [SW3]
                                                       Fa0/1 PC5(V10)  Fa0/21 SRV1(V30)
```
3 × 2960-24TT, câbles droits (Auto-MDIX) entre switches.

## 📒 Plan d'adressage
| VLAN | Réseau | Hôtes |
|---|---|---|
| 10 USERS | 192.168.10.0/24 | PC1 .11 · PC2 .12 · PC5 .15 |
| 20 COMPTA | 192.168.20.0/24 | PC3 .13 · PC4 .14 |
| 30 SERVERS | 192.168.30.0/24 | SRV1 .100 |
| 99 MGMT | 192.168.99.0/24 | SW1 .251 · SW2 .252 · SW3 .253 |
| 999 NATIVE | — | aucun hôte |

## 🛠️ Tâches
1. Créez les VLAN 10, 20, 30, 99, 999 sur **les trois** switches et assignez les ports d'accès.
2. Avant toute config trunk : `show interfaces g0/1 switchport` → mode administratif `dynamic auto`. Le lien forme-t-il un trunk ? (auto + auto = non)
3. Configurez les trunks statiquement : `switchport mode trunk`, `switchport nonegotiate`.
4. VLAN natif 999 sur tous les trunks.
5. `switchport trunk allowed vlan 10,20,30,99` (SW1–SW2) ; SW2–SW3 : `10,30,99` seulement.
6. SVI VLAN 99 sur chaque switch.
7. Tests : PC1 ↔ PC2 ↔ PC5 ✅ ; PC3 ↔ PC4 ✅ ; PC3 → SRV1 ❌ (pas de routage).
8. **Panne volontaire** : sur SW3 remettez le natif à 1. Observez les messages `%CDP-4-NATIVE_VLAN_MISMATCH`. Corrigez.
9. **Panne volontaire 2** : retirez le VLAN 10 de la liste autorisée SW2–SW3. Qui perd la connectivité ? Corrigez avec `switchport trunk allowed vlan add 10`.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show interfaces trunk` | Mode `on`, encapsulation `802.1q`, native `999`, VLAN autorisés et actifs corrects |
| `show interfaces g0/1 switchport` | `Negotiation of Trunking: Off` |
| `ping 192.168.99.253` depuis SW1 | ✅ |

## 🧠 Table DTP à connaître
| | dynamic auto | dynamic desirable | trunk | access |
|---|---|---|---|---|
| **dynamic auto** | access | trunk | trunk | access |
| **dynamic desirable** | trunk | trunk | trunk | access |
| **trunk** | trunk | trunk | trunk | ⚠️ limité |
| **access** | access | access | ⚠️ limité | access |

## 🧠 Questions d'examen
1. Quelle trame n'est pas étiquetée sur un trunk 802.1Q ?
2. Taille du tag 802.1Q ? Champs ?
3. Pourquoi changer le VLAN natif ? (attaque *VLAN hopping / double tagging*)

<details><summary>Réponses</summary>

1. Les trames du VLAN natif.
2. 4 octets : TPID 0x8100, PCP (3 bits, CoS), DEI (1 bit), VLAN ID (12 bits).
3. Le double-tagging exploite le VLAN natif : un VLAN natif inutilisé et `nonegotiate` neutralisent l'attaque.
</details>
