# Lab 4.2 — NAT statique, NAT dynamique et PAT

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 1 h 30 · **Blueprint** 1.7, 4.1

Topologie : **Services** (après le lab 4.1).

## 🎯 Objectifs
- Comprendre inside local / inside global / outside local / outside global.
- Publier un serveur DMZ avec du **NAT statique**.
- Traduire un VLAN avec un **pool dynamique**.
- Donner Internet à tout le reste avec **PAT** (overload) sur l'interface publique.

## 🛠️ Tâches
1. **ISP** : supprimez les routes de retour `10.0.0.0/8` et `172.16.0.0/24` (Internet ne connaît pas les adresses privées !). Gardez `198.51.100.0/24 → 203.0.113.2`. Vérifiez que PC1 → 8.8.8.8 **échoue** maintenant.
2. R1-EDGE : `ip nat inside` sur G0/0/0 et G0/0/2, `ip nat outside` sur G0/0/1.
3. **NAT statique** : SRV-DMZ 172.16.0.10 ↔ 198.51.100.10. Activez HTTP sur SRV-DMZ. Depuis SRV-EXT (navigateur) : `http://198.51.100.10` ✅.
4. **NAT dynamique** : ACL standard `NAT-STAFF` = 10.10.20.0/24 → pool `POOL-STAFF` 198.51.100.20 – 198.51.100.30.
5. **PAT** : ACL standard `NAT-PAT` = 10.10.10.0/24, 10.10.30.0/24, 10.10.99.0/24 → `interface g0/0/1 overload`.
6. Tests : PC1, PC2 (V10) et PC3 (V20) → `http://8.8.8.8`. Puis `show ip nat translations`.
7. Réduisez le pool dynamique à une seule adresse (198.51.100.20 – 198.51.100.20) et ajoutez un 2ᵉ PC en VLAN 20 : que se passe-t-il pour le 2ᵉ PC ? (→ c'est pour cela qu'on utilise PAT).
8. `clear ip nat translation *` et `debug ip nat` (observez les traductions en temps réel).

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ip nat translations` | `--- 198.51.100.10 172.16.0.10 --- ---` (statique) ; entrées `tcp 203.0.113.2:1025 10.10.10.50:1025 8.8.8.8:80 8.8.8.8:80` (PAT) ; `198.51.100.20 10.10.20.50` (dynamique) |
| `show ip nat statistics` | Inside/Outside interfaces, hits/misses, pool usage |
| SRV-EXT → `http://198.51.100.10` | page du SRV-DMZ |

## 🧠 Terminologie (à maîtriser parfaitement)
| Terme | Signification | Exemple |
|---|---|---|
| Inside local | IP réelle de l'hôte interne | 10.10.10.50 |
| Inside global | IP publique qui représente l'hôte interne | 203.0.113.2 / 198.51.100.20 |
| Outside local | IP de l'hôte externe vue depuis l'intérieur | 8.8.8.8 |
| Outside global | IP réelle de l'hôte externe | 8.8.8.8 |

## 🧠 Questions d'examen
1. Pourquoi le NAT statique est-il bidirectionnel et le PAT non ?
2. Combien de sessions théoriques avec PAT sur une IP ? (≈ 65 000 ports par protocole)
3. L'ACL de NAT utilise-t-elle `permit` pour *bloquer* du trafic ? (Non : elle **sélectionne** ce qui est traduit.)
