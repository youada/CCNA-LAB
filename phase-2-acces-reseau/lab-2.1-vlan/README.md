# Lab 2.1 — VLAN & ports d'accès

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟢 · **Durée** 1 h · **Blueprint** 2.1

## 🎯 Objectifs
- Créer et nommer des VLAN, assigner des ports d'accès.
- Configurer un VLAN voix pour un téléphone IP.
- Isoler les ports inutilisés dans un VLAN "blackhole".
- Constater que deux VLAN ne communiquent pas sans routage.

## 🗺️ Topologie
```
              [SW1 2960-24TT]
   Fa0/1   Fa0/2   Fa0/11  Fa0/12  Fa0/21     Fa0/5
   PC1     PC2     PC3     PC4     SRV1       IP-PHONE1 ── PC5 (branché sur le téléphone)
  (V10)   (V10)   (V20)   (V20)   (V30)      (data V10 / voice V50)
```
| Port | Équipement | VLAN |
|---|---|---|
| Fa0/1-2 | PC1, PC2 | 10 USERS |
| Fa0/11-12 | PC3, PC4 | 20 COMPTA |
| Fa0/21 | SRV1 | 30 SERVERS |
| Fa0/5 | IP Phone 7960 (+ PC5 sur son port PC) | data 10 / voice 50 VOICE |
| Autres | — | 666 BLACKHOLE, shutdown |

> Téléphone IP dans PT : onglet *Physical* → branchez l'adaptateur secteur sur le téléphone.

## 📒 Plan d'adressage
| VLAN | Réseau | Hôtes |
|---|---|---|
| 10 USERS | 192.168.10.0/24 | PC1 .11, PC2 .12, PC5 .15 |
| 20 COMPTA | 192.168.20.0/24 | PC3 .13, PC4 .14 |
| 30 SERVERS | 192.168.30.0/24 | SRV1 .100 |
| 50 VOICE | 192.168.50.0/24 | (téléphone, DHCP plus tard) |
| 99 MGMT | 192.168.99.0/24 | SW1 SVI .254 |

## 🛠️ Tâches
1. `show vlan brief` : notez les VLAN par défaut (1, 1002-1005).
2. Créez les VLAN 10, 20, 30, 50, 99, 666 avec leurs noms.
3. Assignez les ports d'accès (`switchport mode access` + `switchport access vlan X`). Utilisez `interface range`.
4. Fa0/5 : `switchport access vlan 10` + `switchport voice vlan 50` + `mls qos trust cos` (optionnel PT).
5. Placez tous les ports inutilisés dans le VLAN 666 et `shutdown`.
6. Déplacez le management : SVI VLAN 99 (192.168.99.254/24) ; `shutdown` sur la SVI VLAN 1.
7. Tests : PC1 → PC2 ✅ ; PC1 → PC3 ❌ (expliquez) ; PC5 → PC1 ✅.
8. Supprimez le VLAN 20 (`no vlan 20`). Que deviennent les ports Fa0/11-12 ? (inactifs !) Recréez-le.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show vlan brief` | Ports dans les bons VLAN, Fa0/5 dans VLAN 10 |
| `show interfaces fa0/5 switchport` | `Access Mode VLAN: 10`, `Voice VLAN: 50` |
| `show interfaces status` | ports inutilisés `disabled` |

## 🧠 Questions d'examen
1. Où sont stockés les VLAN 1-1005 ? (`vlan.dat` en flash) — survivent-ils à `erase startup-config` ?
2. Plage normale vs étendue des VLAN ?
3. Pourquoi ne pas utiliser le VLAN 1 pour les données ou le management ?

<details><summary>Réponses</summary>

1. Dans `flash:vlan.dat` ; ils survivent à `erase startup-config` → il faut aussi `delete flash:vlan.dat`.
2. Normale : 1-1005 ; étendue : 1006-4094.
3. VLAN 1 est le VLAN par défaut de tous les ports, natif des trunks et porte CDP/VTP/DTP : bonne pratique de sécurité = ne rien y mettre.
</details>
