# Lab 2.4 — Spanning Tree : Rapid PVST+

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 2 h · **Blueprint** 2.5

## 🎯 Objectifs
- Observer l'élection du root bridge par défaut, puis la contrôler.
- Répartir la charge : root VLAN 10 = DSW1, root VLAN 20 = DSW2.
- Identifier rôles (root, designated, alternate, backup) et états (discarding, learning, forwarding).
- Sécuriser : PortFast, BPDU Guard, Root Guard.
- Mesurer la convergence après une panne.

## 🗺️ Topologie
```
   [DSW1] ═══════ L1 ═══════ [DSW2]
     │  ╲                    ╱  │
     L2   L4             L3     L5
     │       ╲         ╱        │
     │          ╲   ╱           │
     │            ╳             │
     │          ╱   ╲           │
     │       ╱         ╲        │
   [ASW1]                    [ASW2]
   Fa0/1 PC1 (V10)           Fa0/1 PC3 (V10)
   Fa0/2 PC2 (V20)           Fa0/2 PC4 (V20)
```
| Lien | De | Vers |
|---|---|---|
| L1 | DSW1 G1/0/23 | DSW2 G1/0/23 |
| L2 | DSW1 G1/0/1 | ASW1 G0/1 |
| L3 | DSW2 G1/0/1 | ASW1 G0/2 |
| L4 | DSW1 G1/0/2 | ASW2 G0/1 |
| L5 | DSW2 G1/0/2 | ASW2 G0/2 |

DSW1/DSW2 : 3650-24PS (L2 seulement ici) · ASW1/ASW2 : 2960-24TT. Tous les inter-switch = trunks (natif 999).

Hôtes : VLAN 10 = 192.168.10.0/24 (PC1 .11, PC3 .13) · VLAN 20 = 192.168.20.0/24 (PC2 .12, PC4 .14).

## 🛠️ Tâches
### A. Observation par défaut
1. Configurez VLAN 10, 20, 99, 999 + trunks partout, **sans toucher à STP**.
2. `show spanning-tree vlan 10` sur chaque switch : qui est root ? Pourquoi ? (priorité 32768 + VLAN ID, puis **MAC la plus basse**)
3. Dessinez l'arbre : pour chaque port, rôle et état. Quels ports sont bloqués ?

### B. Contrôle du root et load-sharing
1. `spanning-tree mode rapid-pvst` sur les 4 switches.
2. DSW1 : `spanning-tree vlan 10,99 root primary` et `spanning-tree vlan 20 root secondary`.
3. DSW2 : `spanning-tree vlan 20 root primary` et `spanning-tree vlan 10,99 root secondary`.
4. Vérifiez que les ports bloqués diffèrent selon le VLAN.
5. Bonus : sur ASW1, modifiez le coût de G0/2 pour VLAN 10 (`spanning-tree vlan 10 cost 100`) et observez.

### C. Protection
1. Ports d'accès des ASW : `spanning-tree portfast` + `spanning-tree bpduguard enable` (ou globalement `spanning-tree portfast default` / `spanning-tree portfast bpduguard default`).
2. DSW1/DSW2, ports vers les ASW : `spanning-tree guard root`.
3. **Attaque simulée** : branchez un switch 2960 "pirate" sur ASW1 Fa0/10 (configuré dans VLAN 10, portfast). Que se passe-t-il ? (`err-disabled`). Récupération : `shutdown` / `no shutdown` ou `errdisable recovery cause bpduguard`.

### D. Convergence
1. PC1 → `ping -t 192.168.10.13`.
2. Coupez le lien racine de ASW1 (`shutdown` sur G0/1 de ASW1). Combien de pings perdus ? Comparez avec `spanning-tree mode pvst` (802.1D).

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show spanning-tree vlan 10` (DSW1) | `This bridge is the root`, priorité 24586 |
| `show spanning-tree vlan 20` (DSW2) | `This bridge is the root` |
| `show spanning-tree summary` | `Switch is in rapid-pvst mode`, PortFast/BPDU Guard default |
| `show spanning-tree interface fa0/1 detail` | `portfast`, `bpdu guard is enabled` |
| `show interfaces status err-disabled` | port pirate en `err-disabled` (tâche C3) |

## 🧠 À connaître par cœur
| Vitesse | Coût court (802.1D-1998) | Coût long (802.1t) |
|---|---|---|
| 10 Mb/s | 100 | 2 000 000 |
| 100 Mb/s | 19 | 200 000 |
| 1 Gb/s | 4 | 20 000 |
| 10 Gb/s | 2 | 2 000 |

Ordre de sélection du root port : **coût vers le root le plus bas → Bridge ID émetteur le plus bas → priorité de port → numéro de port**.

| 802.1D | RSTP |
|---|---|
| Blocking / Listening | **Discarding** |
| Learning | Learning |
| Forwarding | Forwarding |
| Blocked port | **Alternate** (vers le root) / **Backup** (même segment) |

## 🧠 Questions d'examen
1. Bridge ID = ? Quels incréments de priorité sont permis ?
2. Différence BPDU Guard vs Root Guard vs BPDU Filter ?
3. Que fait `root primary` exactement ?

<details><summary>Réponses</summary>

1. Priorité (4 bits, multiples de 4096) + extended system ID (VLAN, 12 bits) + MAC.
2. BPDU Guard : err-disable si un BPDU arrive (ports d'accès). Root Guard : port en `root-inconsistent` si un BPDU supérieur arrive (protège la position du root). BPDU Filter : n'envoie/ignore pas les BPDU (dangereux).
3. Met la priorité à 24576 (ou en dessous du root actuel si nécessaire) ; `secondary` = 28672.
</details>
