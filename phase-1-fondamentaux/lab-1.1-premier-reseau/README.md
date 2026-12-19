# Lab 1.1 — Premier réseau & câblage

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟢 · **Durée** 1 h · **Blueprint** 1.1, 1.2, 1.3, 1.4

## 🎯 Objectifs
- Identifier les équipements Packet Tracer (routeur, switch, PC, serveur) et leur rôle.
- Choisir le bon câble : droit, croisé, console, fibre.
- Construire deux LAN reliés par un routeur et tester la connectivité.
- Observer les voyants (liens verts/orange) et comprendre l'état des ports.

## 🗺️ Topologie
```
 PC1 ──┐                                  ┌── PC3
       ├── SW1 ── G0/0/0 [R1] G0/0/1 ── SW2 ┤
 PC2 ──┘   Fa0/24                Fa0/24    └── PC4
                     │ Console
                    PC-ADMIN (câble console → RS232)
```

### Équipements Packet Tracer
| Nom | Modèle | Remarque |
|---|---|---|
| R1 | ISR4331 | |
| SW1, SW2 | 2960-24TT | |
| PC1–PC4, PC-ADMIN | PC-PT | |

### Câblage
| De | Interface | Vers | Interface | Câble |
|---|---|---|---|---|
| PC1 | Fa0 | SW1 | Fa0/1 | Droit (Copper Straight-Through) |
| PC2 | Fa0 | SW1 | Fa0/2 | Droit |
| SW1 | Fa0/24 | R1 | G0/0/0 | Droit |
| PC3 | Fa0 | SW2 | Fa0/1 | Droit |
| PC4 | Fa0 | SW2 | Fa0/2 | Droit |
| SW2 | Fa0/24 | R1 | G0/0/1 | Droit |
| PC-ADMIN | RS232 | R1 | Console | Console (bleu clair) |

## 📒 Plan d'adressage
| Équipement | Interface | IP | Masque | Passerelle |
|---|---|---|---|---|
| R1 | G0/0/0 | 192.168.1.1 | 255.255.255.0 | — |
| R1 | G0/0/1 | 192.168.2.1 | 255.255.255.0 | — |
| PC1 | Fa0 | 192.168.1.10 | 255.255.255.0 | 192.168.1.1 |
| PC2 | Fa0 | 192.168.1.11 | 255.255.255.0 | 192.168.1.1 |
| PC3 | Fa0 | 192.168.2.10 | 255.255.255.0 | 192.168.2.1 |
| PC4 | Fa0 | 192.168.2.11 | 255.255.255.0 | 192.168.2.1 |

## 🛠️ Tâches
1. Placez les équipements et câblez selon le tableau. Notez la couleur des points de lien : pourquoi les liens vers R1 restent-ils **rouges** ?
2. Sur PC-ADMIN : *Desktop → Terminal* (9600 bauds) pour ouvrir la console de R1.
3. Configurez les interfaces de R1 (adresse IP + `no shutdown`).
4. Configurez l'IP statique des 4 PC (*Desktop → IP Configuration*).
5. Testez : PC1 → PC2 (même LAN), PC1 → 192.168.1.1, PC1 → PC3 (LAN distant).
6. Expérimentation câblage : remplacez le câble SW1–R1 par un câble **croisé**. Le lien monte-t-il ? (indice : Auto-MDIX). Remettez un câble droit.
7. Supprimez la passerelle de PC3 puis refaites PC1 → PC3. Expliquez le résultat.

## ✅ Vérifications
| Commande (R1) | Attendu |
|---|---|
| `show ip interface brief` | G0/0/0 et G0/0/1 : `up / up` avec les bonnes IP |
| `show interfaces g0/0/0` | `Full-duplex, 1000Mbps` (ou négocié avec le switch à 100) |
| `show ip route` | Deux routes `C` et deux routes `L` (/32) |

PC1 : `ping 192.168.2.10` → 4 réponses (le premier peut échouer à cause de l'ARP).

## 🧠 Questions d'examen
1. Quelle couche OSI gère l'adressage IP ? Et l'adressage MAC ?
2. Différence entre une route `C` et une route `L` dans la table de routage ?
3. Quand utilise-t-on un câble croisé sans Auto-MDIX ? (PC↔PC, switch↔switch, routeur↔routeur, PC↔routeur)
4. Fibre monomode vs multimode : distances et usage ?
5. Qu'indique un compteur `late collisions` qui augmente sur une interface ? (→ mismatch de duplex)
6. Architecture 2-tiers (collapsed core) vs 3-tiers : quand choisir laquelle ? Qu'est-ce que spine-leaf ?

<details><summary>Réponses</summary>

1. Couche 3 (réseau) / couche 2 (liaison).
2. `C` = réseau directement connecté ; `L` = adresse locale de l'interface elle-même (/32).
3. Entre équipements de même type (MDI↔MDI ou MDIX↔MDIX) : PC↔PC, switch↔switch, routeur↔routeur, PC↔routeur.
4. Monomode (SMF) : laser, dizaines de km, cœur ~9 µm. Multimode (MMF) : LED/VCSEL, quelques centaines de mètres, cœur 50/62,5 µm.
5. Un mismatch de duplex (un côté full, l'autre half).
6. 2-tiers pour un campus petit/moyen (cœur + distribution fusionnés) ; 3-tiers pour un grand campus. Spine-leaf = datacenter : chaque leaf relié à chaque spine, latence prévisible.
</details>

➡️ Solution : [`solution/`](solution/)
