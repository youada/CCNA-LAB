# Lab 3.4 — OSPFv2 multi-accès : élection DR/BDR

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 1 h 30 · **Blueprint** 3.4

## 🎯 Objectifs
- Comprendre pourquoi un segment broadcast élit un DR et un BDR.
- Contrôler l'élection avec `ip ospf priority` et le router-ID.
- Constater que l'élection **n'est pas préemptive**.
- Lire les états `FULL/DR`, `FULL/BDR`, `2WAY/DROTHER`.

## 🗺️ Topologie
```
        Lo0 10.10.1.1/24   Lo0 10.10.2.1/24   Lo0 10.10.3.1/24   Lo0 10.10.4.1/24
            [R1]               [R2]               [R3]               [R4]
           G0/0/0             G0/0/0             G0/0/0             G0/0/0
             │                  │                  │                  │
       ──────┴──────────────────┴────[SW1 2960]────┴──────────────────┴──────
                         Segment broadcast 10.0.123.0/24
```
| Routeur | G0/0/0 | Router-ID | Priorité | Rôle visé |
|---|---|---|---|---|
| R1 | 10.0.123.1/24 | 1.1.1.1 | 255 | **DR** |
| R2 | 10.0.123.2/24 | 2.2.2.2 | 100 | **BDR** |
| R3 | 10.0.123.3/24 | 3.3.3.3 | 1 (défaut) | DROTHER |
| R4 | 10.0.123.4/24 | 4.4.4.4 | 0 | DROTHER (ne peut jamais être élu) |

## 🛠️ Tâches
1. Configurez IP + loopbacks (avec `ip ospf network point-to-point` sur Lo0) + OSPF area 0 **sans** toucher aux priorités. Allumez les routeurs dans l'ordre R1, R2, R3, R4.
2. `show ip ospf neighbor` sur R1 : qui est DR ? (indice : plus haut router-ID… **si tous démarrent en même temps**).
3. Configurez les priorités du tableau. Le DR change-t-il immédiatement ? Non → `clear ip ospf process` sur tous (R4, R3, puis R2, puis R1, ou simultanément).
4. Vérifiez : R3 et R4 voient R1 en `FULL/DR`, R2 en `FULL/BDR`, et entre eux `2WAY/DROTHER`.
5. Éteignez R1 (`shutdown` G0/0/0) : R2 devient DR, un nouveau BDR est élu. Rallumez R1 : reprend-il le rôle de DR ?
6. Mettez un timer Hello différent sur R4 (`ip ospf hello-interval 5`) : que devient le voisinage ? Corrigez.
7. Bonus : changez le type de réseau d'un seul routeur en point-to-point : que se passe-t-il ?

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ip ospf neighbor` (R3) | R1 `FULL/DR`, R2 `FULL/BDR`, R4 `2WAY/DROTHER` |
| `show ip ospf interface g0/0/0` (R1) | `State DR, Priority 255`, `Designated Router (ID) 1.1.1.1`, `Backup ... 2.2.2.2`, Hello 10 / Dead 40 |
| `show ip route ospf` | les 3 loopbacks distantes en /24 |

## 🧠 Questions d'examen
1. Pourquoi un DR ? → réduit les adjacences complètes : n(n-1)/2 → 2(n-2)+1 ; les DROTHER envoient leurs LSU au DR/BDR via **224.0.0.6**, le DR redistribue via **224.0.0.5**.
2. Priorité 0 ? → ne participe pas à l'élection.
3. Timers par défaut broadcast/P2P ? → Hello 10 s / Dead 40 s.
4. Quel type de LSA génère le DR ? → LSA type 2 (Network).
