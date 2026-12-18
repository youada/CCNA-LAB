# Phase 7 — Troubleshooting 🔴

15 tickets d'incident réalistes, comme en entreprise (et comme dans les simulations de l'examen).

## Mode d'emploi
1. Ouvrez le `.pkt` **fonctionnel** indiqué dans le ticket (sauvegardez-en une copie !).
2. Appliquez le script **`casse.txt`** du ticket (idéalement demandez à un ami de le faire, ou appliquez-le puis attendez un jour 😄). **Ne lisez pas** le script en détail.
3. Lisez uniquement le **symptôme** et résolvez avec la [méthodologie](../docs/methodologie-troubleshooting.md).
4. Remplissez pour chaque ticket : *symptôme → hypothèses → commandes utilisées → cause racine → correction → vérification*. Ce journal est une pièce de portfolio.
5. Objectif chrono : < 10 min par ticket.

| Lab | Tickets | Base |
|---|---|---|
| [7.1](lab-7.1-pannes-couches-1-2/) | T01 – T05 : câblage, duplex, VLAN, trunk, STP, EtherChannel | lab 2.4 / 2.5 |
| [7.2](lab-7.2-pannes-couche-3/) | T06 – T10 : adressage, passerelle, OSPF, route statique, HSRP | lab 3.3 / 3.5 |
| [7.3](lab-7.3-pannes-services-securite/) | T11 – T15 : DHCP, NAT, ACL, port-security, DNS/SSH | topologie Services |

Modèle de journal : [`journal-incident-modele.md`](journal-incident-modele.md).
