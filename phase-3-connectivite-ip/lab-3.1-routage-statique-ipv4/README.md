# Lab 3.1 — Table de routage & routage statique IPv4

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 2 h · **Blueprint** 3.1, 3.2, 3.3

Topologie : **Triangle** (voir [README de la phase](../README.md)). Partie IPv4 uniquement.

## 🎯 Objectifs
- Lire et interpréter chaque champ d'une table de routage.
- Configurer routes réseau, hôte (/32), par défaut et **flottantes**.
- Maîtriser les trois syntaxes : next-hop (récursive), interface de sortie (directement connectée), fully specified.
- Vérifier le principe du **longest prefix match**.

## 🛠️ Tâches
1. Configurez toutes les interfaces IPv4 (fichier `triangle-base.pkt`). Vérifiez les voisins directs par ping.
2. **ISP** : route statique vers 10.0.0.0/8 via 203.0.113.2 (pas encore de NAT dans ce lab).
3. **R1** :
   - Route par défaut vers l'ISP : `ip route 0.0.0.0 0.0.0.0 203.0.113.1`
   - LAN R2 via R2 (primaire), via R3 en flottante (AD 5).
   - LAN R3 via R3 (primaire), via R2 en flottante (AD 5).
4. **R2** :
   - Route par défaut via R1 (primaire) et via R3 en flottante (AD 5).
   - LAN R3 en **fully specified** : `ip route 10.3.0.0 255.255.255.0 g0/0/1 10.255.255.10`.
5. **R3** :
   - Route par défaut en **interface + next-hop** via R1, flottante via R2 (AD 5).
   - LAN R2 via R2.
   - **Route hôte** : `ip route 10.2.0.100 255.255.255.255 10.255.255.5` (le trafic vers ce seul hôte passe par R1).
6. Testez PC2 → PC3, PC2 → 8.8.8.8, PC3 → 8.8.8.8. `tracert` pour valider le chemin.
7. **Test de bascule** : `shutdown` R1 G0/0/0. Observez `show ip route static` sur R1 et R2 : les flottantes apparaissent. PC2 → 8.8.8.8 passe désormais par R3. `no shutdown`.
8. **Longest match** : sur R3, `show ip route 10.2.0.100` puis `show ip route 10.2.0.10`. Quelle route est choisie pour chacun ?

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ip route` (R1) | `S* 0.0.0.0/0 [1/0] via 203.0.113.1` = *Gateway of last resort* |
| `show ip route static` (R2) | `S 10.3.0.0/24 [1/0] via 10.255.255.10, GigabitEthernet0/0/1` |
| `show ip route 10.2.0.100` (R3) | `Routing entry for 10.2.0.100/32`, via 10.255.255.5 |
| Après shutdown R1 G0/0/0 : `show ip route static` (R2) | `S* 0.0.0.0/0 [5/0] via 10.255.255.10` |

## 📖 Lire une ligne de table de routage
```
O    10.3.0.0/24 [110/2] via 10.255.255.6, 00:12:34, GigabitEthernet0/0/1
│    │           │   │    │                │          └ interface de sortie
│    │           │   │    │                └ âge de la route
│    │           │   │    └ next-hop
│    │           │   └ métrique
│    │           └ distance administrative
│    └ préfixe / longueur
└ code source (C, L, S, O, D, R, B, *)
```

## 🧠 Exercice d'examen — "Quelle route est utilisée ?"
Table d'un routeur :
```
S    10.0.0.0/8 [1/0] via 192.168.1.1
O    10.10.0.0/16 [110/20] via 192.168.2.1
D    10.10.10.0/24 [90/30720] via 192.168.3.1
S    10.10.10.0/24 [200/0] via 192.168.4.1
O    10.10.10.64/26 [110/50] via 192.168.5.1
S*   0.0.0.0/0 [1/0] via 192.168.6.1
```
Vers quel next-hop partent : a) 10.10.10.70 b) 10.10.10.200 c) 10.10.200.1 d) 10.200.0.1 e) 172.16.0.1 ?

<details><summary>Réponses</summary>

a) 192.168.5.1 (/26 = plus long préfixe : .64–.127) · b) 192.168.3.1 (/24, EIGRP AD 90 < statique AD 200 : la statique est flottante et absente de la table, ici affichée pour l'exercice) · c) 192.168.2.1 (/16) · d) 192.168.1.1 (/8) · e) 192.168.6.1 (défaut).
</details>
