# Lab 4.1 — DHCP : serveur IOS, serveur dédié, relais et client

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 1 h 30 · **Blueprint** 4.3, 4.6

Topologie : **Services** (`services-base.pkt`).

## 🎯 Objectifs
- Configurer un serveur DHCP IOS centralisé (R1-EDGE) pour un VLAN distant.
- Utiliser un serveur DHCP dédié (SRV-DNS) pour un autre VLAN.
- Relayer les requêtes avec `ip helper-address` (DSW1).
- Configurer un routeur en client DHCP.
- Comprendre le processus **DORA** et les options DHCP.

## 🛠️ Tâches
### A. DHCP IOS centralisé (VLAN 10)
1. Sur R1-EDGE : exclure 10.10.10.1 – 10.10.10.49 et 10.10.10.251 – 10.10.10.254.
2. Pool `USERS` : réseau 10.10.10.0/24, `default-router 10.10.10.1`, `dns-server 10.10.30.10`, `domain-name netcorp.local`, bail 7 jours (`lease 7`).
3. DSW1 `interface vlan 10` : `ip helper-address 10.255.255.1`.
4. PC1/PC2 → *IP Configuration → DHCP*. Adresse obtenue ?

### B. Serveur DHCP dédié (VLAN 20)
1. SRV-DNS → *Services → DHCP* : pool `STAFF`, gateway 10.10.20.1, DNS 10.10.30.10, start 10.10.20.50, masque /24, max 100 users → Add → Service **On**.
2. DSW1 `interface vlan 20` : `ip helper-address 10.10.30.10`.
3. PC3 → DHCP.

### C. Observation DORA
1. Mode Simulation, filtre DHCP. PC1 → `ipconfig /release` puis `ipconfig /renew`.
2. Suivez Discover (broadcast) → DSW1 le transforme en **unicast** vers 10.255.255.1 (champ `giaddr` = 10.10.10.1) → Offer → Request → Ack.

### D. Routeur client DHCP (bonus)
1. Ajoutez un routeur `R-HOME` (ISR4331) sur ASW1 Fa0/3 (VLAN 10). Interface : `ip address dhcp`.
2. `show ip interface brief` → adresse obtenue, `show ip route` → route par défaut `S*` apprise par DHCP.

### E. DHCPv6 — concept (bonus)
Sur R1-EDGE G0/0/2 (DMZ) : configurez SLAAC + **DHCPv6 stateless** (DNS distribué par DHCPv6) — voir solution. Sur un PC de la DMZ : *IPv6 Automatic*.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ip dhcp binding` (R1-EDGE) | baux de PC1, PC2 (10.10.10.50+) |
| `show ip dhcp pool` | utilisation du pool, prochaine adresse |
| `show ip dhcp server statistics` | DISCOVER/REQUEST reçus |
| `show running-config interface vlan 10` (DSW1) | `ip helper-address 10.255.255.1` |
| PC3 `ipconfig /all` | 10.10.20.50+, DNS 10.10.30.10 |

## 🧠 Questions d'examen
1. Ports DHCP ? Messages ? Lesquels sont broadcast ?
2. Que relaie `ip helper-address` par défaut (8 services UDP) ?
3. Qu'est-ce que le champ `giaddr` ?
4. Pourquoi `ip dhcp excluded-address` avant la création du pool ?

<details><summary>Réponses</summary>

1. UDP 67 (serveur) / 68 (client). DORA : Discover (broadcast), Offer, Request (broadcast), Ack. Offer/Ack peuvent être broadcast ou unicast selon le flag du client.
2. TFTP 69, DNS 53, Time 37, NetBIOS 137/138, TACACS 49, BOOTP/DHCP 67/68.
3. *Gateway IP address* : renseigné par le relais avec l'IP de l'interface qui a reçu la requête → le serveur choisit le bon pool.
4. Pour éviter qu'une adresse réservée (passerelle, serveurs) ne soit distribuée entre-temps.
</details>
