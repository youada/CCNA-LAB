# Lab 2.6 — CDP & LLDP : documenter un réseau

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟢 · **Durée** 1 h · **Blueprint** 2.3

## 🎯 Objectifs
- Découvrir les voisins avec CDP (propriétaire Cisco) et LLDP (802.1AB, standard).
- Reconstituer un schéma réseau uniquement à partir de la CLI.
- Désactiver CDP/LLDP là où c'est un risque (ports vers l'extérieur / utilisateurs).

## 🗺️ Mise en place (scénario "réseau inconnu")
Reprenez le fichier `.pkt` du **lab 2.5** (ou du 2.4). Demandez à quelqu'un — ou faites-le vous-même en fermant les yeux 😉 — de **masquer les noms des liens** (*Options → Preferences → décocher "Show Port Labels"*). Ajoutez un routeur R1 (ISR4331) relié à DSW1 G1/0/24 (port routé 10.255.255.5/30, R1 = .6/30).

## 🛠️ Tâches
1. Depuis ASW1 uniquement (console), utilisez `show cdp neighbors` et `show cdp neighbors detail` pour remplir le tableau ci-dessous, puis "rebondissez" en Telnet/SSH (ou console) sur chaque voisin découvert.
   | Équipement local | Interface locale | Voisin | Interface voisine | Plateforme | IP de management |
   |---|---|---|---|---|---|
2. Timers CDP : `show cdp` (60 s / holdtime 180 s). Changez-les en 30/90.
3. Activez LLDP sur tous les équipements (`lldp run`). Vérifiez avec `show lldp neighbors detail`.
4. Désactivez CDP sur les ports d'accès utilisateurs (`no cdp enable`) et sur R1 vers "Internet" (interface G0/0/1). Vérifiez avec `show cdp interface` que ces ports n'émettent plus (un PC ne parle pas CDP, mais un attaquant avec un sniffer lirait ces annonces).
5. Désactivez LLDP en émission uniquement sur un port : `no lldp transmit`.
6. Produisez un **schéma propre** (draw.io, ou ASCII) à ajouter dans `images/` : c'est un excellent élément de portfolio.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show cdp neighbors` | Device ID, Local Intrfce, Holdtime, Capability (R, S, I), Platform, Port ID |
| `show cdp interface` | ports où CDP est actif |
| `show lldp neighbors` | voisins LLDP (capabilities B = bridge, R = router) |
| `show cdp traffic` | compteurs CDP |

## 🧠 Questions d'examen
| | CDP | LLDP |
|---|---|---|
| Standard | Cisco | IEEE 802.1AB |
| Timer par défaut | 60 s | 30 s |
| Holdtime | 180 s | 120 s |
| Actif par défaut sur IOS | Oui | Non |
| Commande globale | `cdp run` | `lldp run` |
| Par interface | `cdp enable` | `lldp transmit` / `lldp receive` |

Pourquoi désactiver CDP sur les ports exposés ? → Fuite d'informations (modèle, IOS, IP, VLAN natif) exploitable par un attaquant.
