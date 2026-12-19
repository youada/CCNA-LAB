# Lab 1.5 — ARP, table MAC, TCP/UDP en mode Simulation

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟢 · **Durée** 1 h 30 · **Blueprint** 1.5, 1.13

## 🎯 Objectifs
- Observer l'apprentissage MAC, le flooding et le filtrage d'un switch.
- Suivre un échange ARP, une requête DNS (UDP 53) et une session HTTP (TCP 80 avec 3-way handshake).
- Lire les en-têtes de trames et paquets dans le panneau PDU de Packet Tracer.

## 🗺️ Topologie
```
PC1 ─┐                              ┌─ SRV-WEB (192.168.1.100) HTTP + DNS
PC2 ─┼─ SW1 ── Fa0/24 ─ G0/0/0 [R1] │
PC3 ─┘                  G0/0/1 ─────┘  (via SW2)
```
| Équipement | IP / Masque | Passerelle | Rôle |
|---|---|---|---|
| R1 G0/0/0 | 192.168.0.1/24 | — | |
| R1 G0/0/1 | 192.168.1.1/24 | — | |
| PC1/PC2/PC3 | 192.168.0.11/.12/.13 | 192.168.0.1 | DNS 192.168.1.100 |
| SRV-WEB | 192.168.1.100/24 | 192.168.1.1 | Services HTTP ON, DNS ON (A : `www.lab.local` → 192.168.1.100) |

## 🛠️ Tâches
### A. Table MAC
1. Sur SW1 : `clear mac address-table dynamic` puis `show mac address-table` (vide).
2. Passez en **mode Simulation**, filtres : ARP, ICMP. PC1 → `ping 192.168.0.12`.
3. Avancez pas à pas (*Capture/Forward*) : notez que la requête ARP (broadcast `FFFF.FFFF.FFFF`) est **floodée**, que la réponse est **unicast**.
4. Retour en Realtime : `show mac address-table` → les MAC de PC1 et PC2 apparaissent. Aging time par défaut : `show mac address-table aging-time` (300 s).

### B. ARP
1. PC1 : `arp -a` puis `arp -d`.
2. PC1 → `ping 192.168.1.100`. Quelle adresse MAC PC1 met-il en destination ? (celle de **la passerelle**, pas du serveur !)
3. R1 : `show ip arp`.

### C. DNS + HTTP
1. Filtres : DNS, TCP, HTTP. PC1 → *Web Browser* → `http://www.lab.local`.
2. Identifiez : requête DNS (UDP, port dst 53) → réponse → SYN → SYN-ACK → ACK → HTTP GET → HTTP 200.
3. Ouvrez un PDU et notez : ports source (éphémère > 1024) et destination, flags TCP, TTL décrémenté par R1.

## ✅ Vérifications
- La table MAC de SW1 associe chaque MAC à son port.
- La table ARP de PC1 contient la MAC de 192.168.0.1 pour joindre le serveur.
- Le navigateur affiche la page du serveur.

## 🧠 Questions d'examen
1. Citez 4 différences entre TCP et UDP.
2. Que fait un switch d'une trame dont la MAC destination est inconnue ?
3. Pourquoi le TTL diminue-t-il de 1 en traversant R1 mais pas SW1 ?
4. Quelles adresses changent (MAC ? IP ?) à chaque saut ?

<details><summary>Réponses</summary>

1. TCP : orienté connexion, fiable (ACK, retransmission), séquencement, contrôle de flux (fenêtrage). UDP : sans connexion, sans garantie, en-tête de 8 octets, faible latence (voix, DNS, DHCP, TFTP, SNMP, Syslog).
2. Elle est floodée sur tous les ports du VLAN sauf celui d'entrée (unknown unicast flooding).
3. Le TTL est un champ IP (couche 3) ; le switch L2 ne touche pas à l'en-tête IP.
4. Les MAC changent à chaque saut ; les IP restent identiques (sauf NAT).
</details>
