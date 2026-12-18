# Lab 2.7 — WLAN : WLC + Lightweight AP, WPA2-PSK, un VLAN par SSID

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 2 h · **Blueprint** 1.11, 2.6, 2.7, 2.9, 5.10

## 🎯 Objectifs
- Comprendre l'architecture *split-MAC* : LAP ↔ WLC via tunnel **CAPWAP** (UDP 5246 contrôle / 5247 données).
- Configurer un WLC-2504 via sa GUI web.
- Créer deux WLAN (STAFF et GUEST) chacun mappé sur son VLAN via des interfaces dynamiques.
- Connecter des laptops/smartphones en WPA2-PSK (AES).

## 🗺️ Topologie
```
                        [R1] (passerelle Internet, optionnel)
                          │ G0/0/0 ─ G1/0/24 (routé)
                 [DSW1 3650-24PS]  ip routing + DHCP pour VLAN 40/41/99
        G1/0/1 trunk   │ G1/0/2 (access V99, PoE)  G1/0/3 (access V99, PoE)   G1/0/10 (V99)
       [WLC1 2504]   [LAP1]                         [LAP2]                     PC-ADMIN
        port Gig1                 ))) Laptop1 (STAFF)  ))) Smartphone1 (GUEST)
```
| Équipement | Modèle PT |
|---|---|
| DSW1 | 3650-24PS (+ AC-POWER-SUPPLY) — fournit le **PoE** aux LAP |
| WLC1 | WLC-2504 |
| LAP1, LAP2 | LAP-PT (ou 3702i) |
| Laptop1 | Laptop-PT : *Physical* → éteindre, retirer la carte Ethernet, insérer **WPC300N**, rallumer |
| Smartphone1 | SMARTPHONE-PT |

## 📒 Plan d'adressage
| VLAN | Nom | Réseau | Passerelle (SVI DSW1) | Usage |
|---|---|---|---|---|
| 99 | MGMT | 192.168.99.0/24 | .1 | WLC .10, LAP en DHCP, PC-ADMIN .20 |
| 40 | WIFI-STAFF | 192.168.40.0/24 | .1 | clients STAFF (DHCP) |
| 41 | WIFI-GUEST | 192.168.41.0/24 | .1 | clients GUEST (DHCP) |

| Interface WLC | VLAN | IP | Passerelle |
|---|---|---|---|
| management | 99 (untagged ou tag 99) | 192.168.99.10/24 | 192.168.99.1 |
| staff (dynamique) | 40 | 192.168.40.10/24 | 192.168.40.1 |
| guest (dynamique) | 41 | 192.168.41.10/24 | 192.168.41.1 |

## 🛠️ Tâches
### A. Infrastructure filaire (DSW1)
1. VLAN 40, 41, 99 ; `ip routing` ; SVI .1 dans chaque VLAN.
2. Pools DHCP (exclure .1-.20) pour 40, 41, 99. Pour le VLAN 99, l'option 43 n'est pas nécessaire dans PT car WLC et LAP partagent le même sous-réseau (découverte CAPWAP par broadcast).
3. G1/0/1 vers WLC : trunk, VLAN autorisés 40,41,99 (le management du WLC sera *untagged* → VLAN natif 99 ; voir solution).
4. G1/0/2-3 vers LAP : `switchport access vlan 99` + `spanning-tree portfast`.

### B. WLC — configuration initiale
1. Cliquez sur WLC1 → onglet *Config* → *Management* : IP 192.168.99.10 / 255.255.255.0, passerelle 192.168.99.1 (selon la version PT, l'assistant initial peut aussi se faire en GUI via `http://192.168.1.1` depuis un PC branché directement).
2. Depuis PC-ADMIN : navigateur → `https://192.168.99.10` → créez le compte admin (`admin` / `Cisco123!`).
3. Les LAP doivent rejoindre le WLC (voyant vert, `Monitor → Access Points` / onglet *Wireless → All APs*).

### C. WLC — interfaces dynamiques et WLAN
1. *Controller → Interfaces → New* : `staff`, VLAN 40, IP 192.168.40.10, GW .1, port 1, DHCP primaire 192.168.40.1.
2. Idem `guest`, VLAN 41.
3. *WLANs → Create New* : profil `STAFF`, SSID `NetCorp-Staff`, ID 1 → *General* : Status Enabled, Interface `staff` → *Security* : WPA2, AES, PSK `NetCorpWifi2026` → Apply.
4. `GUEST`, SSID `NetCorp-Guest`, ID 2, interface `guest`, WPA2-PSK `Guest2026!`. Bonus : *QoS* → Bronze (background).
5. Connectez Laptop1 à `NetCorp-Staff` (*Desktop → PC Wireless → Connect*) et Smartphone1 à `NetCorp-Guest`.

### D. Tests
- Laptop1 obtient une IP en 192.168.40.x, Smartphone1 en 192.168.41.x.
- Laptop1 → ping PC-ADMIN ✅.
- Bonus sécurité : bloquer GUEST → réseaux internes avec une ACL sur DSW1 (vous saurez le faire au lab 5.2).

## ✅ Vérifications
| Où | Quoi |
|---|---|
| DSW1 `show ip dhcp binding` | baux pour LAP (VLAN 99) et clients Wi-Fi |
| GUI WLC *Monitor → Summary* | 2 AP, 2 WLAN, clients associés |
| GUI WLC *Monitor → Clients* | MAC client, AP, WLAN, IP |
| Laptop1 `ipconfig` | 192.168.40.x, GW 192.168.40.1 |

## 🧠 Questions d'examen
1. Autonomous AP vs Lightweight AP vs Cloud-managed (Meraki) ?
2. Modes d'AP : local, FlexConnect, monitor, sniffer, rogue detector, SE-Connect, bridge ?
3. Canaux non chevauchants en 2,4 GHz ?
4. Port WLC : service port, distribution system port, redundancy port, console. Que relie-t-on en LAG ?
5. WPA / WPA2 / WPA3 : chiffrement ? Personnel vs Entreprise ?

<details><summary>Réponses</summary>

1. Autonome = config individuelle ; LAP = géré par WLC via CAPWAP (split-MAC : temps réel sur l'AP, gestion sur le WLC) ; cloud = WLC dans le cloud.
2. Local (défaut, CAPWAP vers WLC, tout le trafic tunnelisé), FlexConnect (commutation locale possible si le lien WAN tombe), Monitor (IDS/RF), Sniffer (capture vers analyseur), Rogue detector, SE-Connect (analyse spectre), Bridge/Mesh.
3. 1, 6 et 11.
4. Distribution system ports (données + management) — regroupables en LAG (EtherChannel `mode on`, pas de LACP/PAgP) ; service port = management hors bande.
5. WPA : TKIP/RC4 ; WPA2 : AES-CCMP ; WPA3 : AES-GCMP + SAE (remplace PSK), PMF obligatoire. Personnel = PSK/SAE ; Entreprise = 802.1X/EAP + RADIUS.
</details>
