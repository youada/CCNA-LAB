# Lab 3.2 — Routage statique IPv6

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 1 h 30 · **Blueprint** 1.8, 3.3

Topologie : **Triangle** — ajoutez la couche IPv6 (dual-stack) par-dessus le lab 3.1.

## 🎯 Objectifs
- Activer `ipv6 unicast-routing` et adresser en dual-stack.
- Configurer des routes IPv6 : récursive (GUA), directement connectée, **fully specified avec LLA** (obligatoire avec un next-hop link-local), par défaut `::/0`, flottante, hôte /128.

## 🛠️ Tâches
1. Tous les routeurs (y compris ISP) : `ipv6 unicast-routing`, adresses GUA + LLA du tableau.
2. PC2 et PC3 : adresses statiques (ou SLAAC, au choix).
3. **ISP** : `ipv6 route 2001:db8:acad::/48 2001:db8:ffff::2` (résumé du client).
4. **R1** :
   - `ipv6 route ::/0 2001:db8:ffff::1`
   - LAN R2 (`2001:db8:acad:2::/64`) via **LLA** de R2 : `ipv6 route 2001:db8:acad:2::/64 g0/0/0 fe80::2` ; flottante via R3 AD 5.
   - LAN R3 via GUA de R3 (`2001:db8:acad:13::3`) ; flottante via R2 AD 5.
5. **R2** : `::/0` via `g0/0/0 fe80::1` + flottante `::/0` via `g0/0/1 fe80::3` AD 5 ; LAN R3 via `2001:db8:acad:23::3`.
6. **R3** : `::/0` via `2001:db8:acad:13::1` + flottante via R2 AD 5 ; LAN R2 via `g0/0/1 fe80::2`.
7. Bonus : route hôte `/128` sur R3 vers `2001:db8:acad:2::100/128` via R1.
8. Tests : PC2 → `ping 2001:4860:4860::8888`, `tracert` IPv6, bascule en coupant R1 G0/0/0.
9. **Piège** : essayez `ipv6 route 2001:db8:acad:2::/64 fe80::2` sans interface. Que répond IOS ? Pourquoi ?

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ipv6 route static` | routes `S` avec `[1/0]` |
| `show ipv6 route ::/0` (R2) | via `FE80::1, GigabitEthernet0/0/0` |
| `show ipv6 interface brief` | GUA + LLA |
| `ping ipv6 2001:4860:4860::8888 source 2001:db8:acad:3::1` (R3) | ✅ |

## 🧠 Questions d'examen
1. Pourquoi un next-hop LLA exige-t-il une interface de sortie ?
2. Équivalent IPv6 de la route par défaut ?
3. Que se passe-t-il si `ipv6 unicast-routing` est absent ?

<details><summary>Réponses</summary>

1. Une même LLA (fe80::1) peut exister sur toutes les interfaces : sans interface, le routeur ne sait pas sur quel lien la chercher. Tâche 9 : IOS refuse (`Interface has to be specified for a link-local nexthop`).
2. `::/0`.
3. Le routeur se comporte comme un hôte IPv6 : pas de RA envoyés, pas de forwarding entre interfaces.
</details>
