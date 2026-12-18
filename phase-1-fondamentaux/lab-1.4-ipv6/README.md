# Lab 1.4 — IPv6 : adressage et configuration

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟢 · **Durée** 1 h 30 · **Blueprint** 1.8, 1.9, 1.10

## 🎯 Objectifs
- Comprendre et abréger une adresse IPv6 (règles `0` et `::`).
- Configurer GUA statique, LLA manuelle, EUI-64.
- Activer le routage IPv6 et observer SLAAC sur les clients.
- Identifier les types d'adresses : GUA, ULA, LLA, multicast (ff02::1, ff02::2), anycast, loopback `::1`.

## 📐 Exercice papier
Abrégez : `2001:0db8:0000:0000:00a0:0000:0000:0001` · `fe80:0000:0000:0000:0201:42ff:fe9a:0c01` · `ff02:0000:0000:0000:0000:0000:0000:0002`
Calculez l'interface-ID EUI-64 de la MAC `0060.47A2.9B11`.

<details><summary>Corrigé</summary>

- `2001:db8::a0:0:0:1` (le `::` remplace le PREMIER plus long groupe de zéros ; un seul `::` par adresse)
- `fe80::201:42ff:fe9a:c01`
- `ff02::2` (tous les routeurs, lien local)
- EUI-64 : `0060.47A2.9B11` → insérer `FFFE` au milieu → `0060:47FF:FEA2:9B11` → inverser le 7ᵉ bit (00 → 02) → **`0260:47ff:fea2:9b11`**
</details>

## 🗺️ Topologie
```
PC1 ─ SW1 ─ G0/0/0 [R1] G0/0/2 ── G0/0/2 [R2] G0/0/0 ─ SW2 ─ PC2
                                                    (PC2 en SLAAC)
```
R1/R2 : ISR4331 · SW1/SW2 : 2960 · PC1/PC2 : PC-PT.

## 📒 Plan d'adressage
| Équipement | Interface | IPv6 | LLA |
|---|---|---|---|
| R1 | G0/0/0 | 2001:db8:acad:1::1/64 | fe80::1 |
| R1 | G0/0/2 | 2001:db8:acad:12::1/64 | fe80::1 |
| R2 | G0/0/2 | 2001:db8:acad:12::2/64 | fe80::2 |
| R2 | G0/0/0 | 2001:db8:acad:2::/64 **eui-64** | fe80::2 |
| PC1 | Fa0 | 2001:db8:acad:1::10/64, GW fe80::1 | auto |
| PC2 | Fa0 | **Auto Config (SLAAC)** | auto |

## 🛠️ Tâches
1. Sur R1 et R2 : `ipv6 unicast-routing` (sans cela, le routeur n'envoie pas de RA et ne route pas l'IPv6).
2. Configurez les adresses (y compris `ipv6 address fe80::1 link-local`).
3. Sur R2 G0/0/0 : `ipv6 address 2001:db8:acad:2::/64 eui-64`. Relevez l'adresse générée.
4. PC1 : statique. PC2 : *IPv6 Configuration → Automatic*. Quelle adresse et passerelle obtient PC2 ?
5. Routes statiques IPv6 (aperçu de 3.2) :
   - R1 : `ipv6 route 2001:db8:acad:2::/64 2001:db8:acad:12::2`
   - R2 : `ipv6 route 2001:db8:acad:1::/64 2001:db8:acad:12::1`
6. PC1 → `ping 2001:db8:acad:2::<id de PC2>`.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ipv6 interface brief` | GUA + LLA sur chaque interface |
| `show ipv6 interface g0/0/0` | Groupes rejoints : `FF02::1`, `FF02::2`, `FF02::1:FFxx:xxxx` (solicited-node) |
| `show ipv6 route` | `C`, `L` et `S` |
| `show ipv6 neighbors` | Table NDP (équivalent ARP) |
| PC2 `ipconfig` | GUA 2001:db8:acad:2:xxxx (EUI-64), passerelle fe80::2 |

## 🧠 Questions d'examen
1. Quel protocole remplace ARP en IPv6 ? Quels messages ICMPv6 utilise-t-il ?
2. Différence SLAAC / DHCPv6 stateless / DHCPv6 stateful ?
3. À quoi sert l'adresse multicast solicited-node ?
4. Préfixes : `2000::/3`, `fc00::/7`, `fe80::/10`, `ff00::/8` ?

<details><summary>Réponses</summary>

1. NDP : NS/NA (résolution), RS/RA (découverte de routeur), Redirect.
2. SLAAC : préfixe via RA, l'hôte génère son ID ; stateless DHCPv6 : SLAAC + options (DNS) via DHCPv6 ; stateful : adresse complète attribuée par le serveur DHCPv6.
3. Résolution d'adresse efficace : un NS ciblé (ff02::1:ffXX:XXXX) au lieu d'un broadcast.
4. GUA · ULA (fd00::/8 en pratique) · Link-local · Multicast.
</details>
