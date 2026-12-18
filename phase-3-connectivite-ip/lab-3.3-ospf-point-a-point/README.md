# Lab 3.3 — OSPFv2 single-area (point-à-point)

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 2 h · **Blueprint** 3.4

Topologie : **Triangle**. Repartez de `triangle-base.pkt` (IPv4 seulement, **aucune route statique** sauf la défaut de R1 et la route de l'ISP).

## 🎯 Objectifs
- Configurer OSPFv2 area 0 avec les deux méthodes : `network` et `ip ospf <pid> area <a>` sur l'interface.
- Fixer les router-ID, utiliser `passive-interface`, le type de réseau point-to-point.
- Ajuster la bande passante de référence et les coûts pour influencer le chemin.
- Propager une route par défaut avec `default-information originate`.
- Diagnostiquer une adjacence qui ne monte pas.

## 📒 Paramètres OSPF
| Routeur | Router-ID | Méthode | Interfaces passives |
|---|---|---|---|
| R1 | 1.1.1.1 | `network` | Lo1 |
| R2 | 2.2.2.2 | `network` (wildcards exactes /30) | G0/0/2 |
| R3 | 3.3.3.3 | `ip ospf 1 area 0` sur interface | G0/0/2 |

## 🛠️ Tâches
1. R1 : `router ospf 1`, `router-id 1.1.1.1`, `network 10.0.0.0 0.255.255.255 area 0` (attention : ne doit **pas** inclure 203.0.113.0/30 → OSPF jamais vers l'ISP).
2. R1 Lo1 : `ip ospf network point-to-point` (sinon OSPF annonce la loopback en /32).
3. R2 : network précis par interface (ex. `network 10.255.255.0 0.0.0.3 area 0`).
4. R3 : configuration directement sur les interfaces.
5. Toutes les liaisons inter-routeurs : `ip ospf network point-to-point` (pas d'élection DR/BDR, adjacence plus rapide).
6. `passive-interface` sur les LAN (pas de Hello vers les PC, mais réseau toujours annoncé).
7. `auto-cost reference-bandwidth 10000` sur **tous** les routeurs (10 Gb/s = coût 1). Pourquoi est-ce important avec des liens Gigabit ?
8. R1 : `default-information originate` (R1 a déjà une statique 0/0 vers l'ISP).
9. **Ingénierie de trafic** : faites passer le trafic R2 → LAN R3 **par R1** en augmentant le coût de R2 G0/0/1 (`ip ospf cost 100`). Vérifiez avec `tracert`.
10. **Pannes à créer puis réparer** (une à la fois) :
    - Hello-interval 5 sur R2 G0/0/0 uniquement
    - Router-ID dupliqué (R3 en 2.2.2.2)
    - Area 1 sur R3 G0/0/0
    - Masque /29 sur R3 G0/0/1 (et pas sur R2)
    - Interface passive par erreur sur un lien de transit

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ip ospf neighbor` | 2 voisins par routeur, état `FULL/  -` (pas de DR en P2P) |
| `show ip route ospf` | `O` pour les LAN distants, `O*E2 0.0.0.0/0` sur R2/R3 |
| `show ip protocols` | Router-ID, réseaux, interfaces passives, distance 110 |
| `show ip ospf interface brief` | Cost, State `P2P`, Nbrs F/C 1/1 |
| PC2 `ping 8.8.8.8` | ✅ |

## 🧠 Notions clés
- **Router-ID** : 1) `router-id` manuel 2) plus haute IP de loopback 3) plus haute IP d'interface active. Changement → `clear ip ospf process`.
- **Coût** = bande passante de référence / bande passante interface (défaut référence = 100 Mb/s → FastEthernet et Gigabit = coût 1 !).
- **Paramètres devant correspondre** pour une adjacence : area, hello/dead timers, sous-réseau/masque, authentification, type de réseau (stub flags), MTU. Router-ID doit être **unique**.
- **États** : Down → Init → 2-Way → ExStart → Exchange → Loading → Full.
- **Paquets** : Hello (1), DBD (2), LSR (3), LSU (4), LSAck (5). Multicast 224.0.0.5 (tous les routeurs OSPF), 224.0.0.6 (DR/BDR).

## 🧠 Questions d'examen
1. Pourquoi `O*E2` pour la route par défaut ?
2. Quel est le coût OSPF d'un lien FastEthernet avec la référence par défaut ? Et avec 10000 ?

<details><summary>Réponses</summary>

1. La route par défaut est injectée comme LSA externe de type 5, métrique E2 (coût fixe de 1, ne s'incrémente pas).
2. 100/100 = 1 ; 10000/100 = 100.
</details>
