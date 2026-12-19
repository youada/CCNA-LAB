# Lab 5.2 — ACL standard, étendues, nommées et IPv6

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 2 h · **Blueprint** 5.6

Topologie : **Services** (Phase 4).

## 🎯 Objectifs
- Calculer des wildcard masks.
- Appliquer la règle de placement : **standard près de la destination, étendue près de la source**.
- Écrire des ACL étendues nommées avec numéros de séquence, les modifier sans tout réécrire.
- Protéger le périmètre Internet et la DMZ (`established`, ordre NAT/ACL).
- Filtrer de l'IPv6 (`ipv6 traffic-filter`).

## 📐 Échauffement wildcards
| Besoin | Wildcard |
|---|---|
| 10.10.10.0/24 | 0.0.0.255 |
| 10.10.0.0/16 | 0.0.255.255 |
| 172.16.0.0/27 | ? |
| 192.168.1.64/26 | ? |
| un seul hôte 10.10.30.10 | ? |
| tous les sous-réseaux impairs de 10.10.x.0/24 (x impair) | ? |

<details><summary>Réponses</summary>

0.0.0.31 · 0.0.0.63 · `host 10.10.30.10` (= 0.0.0.0) · `10.10.1.0 0.0.254.255`
</details>

## 📋 Politique de sécurité à implémenter
| # | Exigence | Type d'ACL / emplacement |
|---|---|---|
| P1 | Seul le VLAN 99 (MGMT) peut administrer les équipements en SSH | Standard `10` sur les VTY (déjà fait au 4.5) |
| P2 | Le VLAN 10 (USERS) peut : obtenir une adresse DHCP, utiliser le DNS interne, le FTP de SRV-FTP, pinguer partout, aller sur Internet. Il ne doit **pas** accéder au VLAN 99 ni aux autres services du VLAN 30. | Étendue nommée `USERS-IN`, **in** sur SVI VLAN 10 (DSW1) |
| P3 | Depuis Internet : seul HTTP vers le serveur DMZ (198.51.100.10) est autorisé, plus le trafic retour des sessions initiées de l'intérieur (TCP établi, réponses DNS, ICMP utiles). Tout le reste est bloqué et journalisé. | Étendue nommée `OUTSIDE-IN`, **in** sur R1-EDGE G0/0/1 |
| P4 | La DMZ ne peut **jamais** initier de connexion vers le réseau interne (sauf réponses HTTP). | Étendue nommée `DMZ-IN`, **in** sur R1-EDGE G0/0/2 |
| P5 | (IPv6, bonus) Bloquer Telnet IPv6 vers la DMZ, autoriser le reste. | `ipv6 access-list`, `ipv6 traffic-filter` |

## 🛠️ Tâches
1. Écrivez chaque ACL **sur papier** avant de la saisir. Réfléchissez au deny implicite final !
2. Implémentez P2 et testez :
   - PC1 `ipconfig /renew` ✅ (indice : le DHCP Discover a une source 0.0.0.0 et une destination broadcast…)
   - PC1 `nslookup log.netcorp.local` ✅ ; `ftp 10.10.30.40` ✅ ; `ping 10.10.30.20` ✅ ; navigateur `http://10.10.30.20` ❌ ; `ssh 10.10.99.251` ❌ ; `http://8.8.8.8` ✅.
3. Implémentez P3. Points clés :
   - Sur une interface **outside**, l'ACL entrante est évaluée **avant** la traduction NAT → la destination à autoriser est l'**inside global** 198.51.100.10.
   - Testez depuis SRV-EXT : `http://198.51.100.10` ✅, `ping 203.0.113.2` ❌ ; depuis PC1 : `http://www.internet.com` ✅.
4. Implémentez P4. Testez depuis SRV-DMZ : `ping 10.10.10.50` ❌ ; `ping 8.8.8.8` ✅.
5. **Édition** : insérez dans `USERS-IN` une ligne n°35 qui autorise HTTP vers 10.10.30.20 sans retaper l'ACL. Puis supprimez-la (`no 35`).
6. `show access-lists` : observez les compteurs de *matches*.
7. Bonus P5.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show access-lists` | ACL avec numéros de séquence et compteurs |
| `show ip interface vlan 10` (DSW1) | `Inbound access list is USERS-IN` |
| `show ip interface g0/0/1` (R1-EDGE) | `Inbound access list is OUTSIDE-IN` |
| `show ipv6 access-list` | ACL IPv6 |

## 🧠 Règles d'or
- Une ACL par **interface**, par **sens**, par **protocole** (IPv4/IPv6).
- Traitement **séquentiel**, premier match, **deny any implicite** (IPv6 : aussi `permit icmp nd-na/nd-ns` implicites avant le deny).
- Standard : 1–99, 1300–1999 (source uniquement). Étendue : 100–199, 2000–2699.
- Une ACL appliquée à une VTY se fait avec `access-class`, sur une interface avec `ip access-group`.
- Le trafic **généré** par le routeur lui-même n'est pas filtré par une ACL sortante.
