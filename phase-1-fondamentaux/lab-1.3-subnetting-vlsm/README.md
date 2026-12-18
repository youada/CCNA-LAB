# Lab 1.3 — Adressage IPv4 & subnetting VLSM

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟢 · **Durée** 2 h · **Blueprint** 1.6, 1.7, 1.10

## 🎯 Objectifs
- Découper un bloc d'adresses avec VLSM selon des besoins en hôtes.
- Calculer réseau, broadcast, plage utilisable, masque et wildcard.
- Appliquer et vérifier l'adressage sur une topologie à 2 routeurs.

## 📐 Exercice papier (à faire AVANT Packet Tracer)
Bloc attribué : **192.168.50.0/24**. Besoins :
| Réseau | Hôtes nécessaires |
|---|---|
| LAN-A (Ventes) | 100 |
| LAN-B (Compta) | 50 |
| LAN-C (RH) | 20 |
| LAN-D (Direction) | 10 |
| WAN R1–R2 | 2 |

Règle VLSM : **trier du plus grand au plus petit**, puis allouer de façon contiguë. Remplissez :
| Réseau | Préfixe | Adresse réseau | 1ʳᵉ utilisable | Dernière utilisable | Broadcast |
|---|---|---|---|---|---|
| LAN-A | /? | | | | |
| LAN-B | /? | | | | |
| LAN-C | /? | | | | |
| LAN-D | /? | | | | |
| WAN | /? | | | | |

<details><summary>Corrigé</summary>

| Réseau | Préfixe | Réseau | 1ʳᵉ | Dernière | Broadcast |
|---|---|---|---|---|---|
| LAN-A | /25 (126 hôtes) | 192.168.50.0 | .1 | .126 | .127 |
| LAN-B | /26 (62) | 192.168.50.128 | .129 | .190 | .191 |
| LAN-C | /27 (30) | 192.168.50.192 | .193 | .222 | .223 |
| LAN-D | /28 (14) | 192.168.50.224 | .225 | .238 | .239 |
| WAN | /30 (2) | 192.168.50.240 | .241 | .242 | .243 |

Espace libre restant : 192.168.50.244 – .255 (pour 3 autres liens /30).
</details>

## 🗺️ Topologie
```
LAN-A ─ SW-A ─ G0/0/0 ┐                       ┌ G0/0/0 ─ SW-C ─ LAN-C
                     [R1] G0/0/2 ── G0/0/2 [R2]
LAN-B ─ SW-B ─ G0/0/1 ┘        WAN            └ G0/0/1 ─ SW-D ─ LAN-D
```
Équipements : R1, R2 = ISR4331 ; SW-A…SW-D = 2960-24TT ; 1 PC par LAN (PC-A…PC-D) sur Fa0/1 ; switch → routeur via Fa0/24 (câbles droits). R1↔R2 : câble droit (Auto-MDIX) ou croisé.

## 📒 Plan d'adressage (convention : routeur = 1ʳᵉ adresse, PC = dernière)
| Équipement | Interface | IP | Masque |
|---|---|---|---|
| R1 | G0/0/0 | 192.168.50.1 | 255.255.255.128 |
| R1 | G0/0/1 | 192.168.50.129 | 255.255.255.192 |
| R1 | G0/0/2 | 192.168.50.241 | 255.255.255.252 |
| R2 | G0/0/0 | 192.168.50.193 | 255.255.255.224 |
| R2 | G0/0/1 | 192.168.50.225 | 255.255.255.240 |
| R2 | G0/0/2 | 192.168.50.242 | 255.255.255.252 |
| PC-A | Fa0 | 192.168.50.126 | /25, GW .1 |
| PC-B | Fa0 | 192.168.50.190 | /26, GW .129 |
| PC-C | Fa0 | 192.168.50.222 | /27, GW .193 |
| PC-D | Fa0 | 192.168.50.238 | /28, GW .225 |

## 🛠️ Tâches
1. Construisez la topologie et configurez les interfaces.
2. Configurez les PC. Vérifiez sur chacun avec `ipconfig /all` (*Command Prompt*).
3. Ajoutez une **route statique** sur chaque routeur pour atteindre les LAN distants (aperçu du lab 3.1) :
   - R1 : `ip route 192.168.50.192 255.255.255.192 192.168.50.242` (résume LAN-C + LAN-D !)
   - R2 : `ip route 192.168.50.0 255.255.255.128 192.168.50.241` et `ip route 192.168.50.128 255.255.255.192 192.168.50.241`
4. Testez PC-A → PC-D.
5. **Piège** : configurez volontairement PC-B en 192.168.50.191. Que dit le PC ? Pourquoi ?

## ✅ Vérifications
- `show ip interface brief` : toutes les interfaces utilisées `up/up`.
- `show ip route` (R1) : `C 192.168.50.0/25`, `C 192.168.50.128/26`, `C 192.168.50.240/30`, `S 192.168.50.192/26`.
- Ping complet entre les 4 PC.

## 🧠 Entraînement subnetting (chrono < 30 s par ligne)
| Adresse | Réseau ? | Broadcast ? | Nb hôtes ? |
|---|---|---|---|
| 10.45.77.200/19 | | | |
| 172.20.130.5/21 | | | |
| 192.168.7.99/27 | | | |
| 10.1.1.1/30 | | | |
| 172.31.255.254/12 | | | |

<details><summary>Réponses</summary>

| Adresse | Réseau | Broadcast | Hôtes |
|---|---|---|---|
| 10.45.77.200/19 | 10.45.64.0 | 10.45.95.255 | 8190 |
| 172.20.130.5/21 | 172.20.128.0 | 172.20.135.255 | 2046 |
| 192.168.7.99/27 | 192.168.7.96 | 192.168.7.127 | 30 |
| 10.1.1.1/30 | 10.1.1.0 | 10.1.1.3 | 2 |
| 172.31.255.254/12 | 172.16.0.0 | 172.31.255.255 | 1 048 574 |
</details>

**Plages privées RFC 1918** : 10.0.0.0/8 · 172.16.0.0/12 · 192.168.0.0/16. APIPA : 169.254.0.0/16.
