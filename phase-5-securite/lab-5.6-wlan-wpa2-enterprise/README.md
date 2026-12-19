# Lab 5.6 — WLAN WPA2-Enterprise (802.1X + RADIUS)

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 1 h 30 · **Blueprint** 1.11, 2.9, 5.9, 5.10

Topologie : reprenez le **lab 2.7** (DSW1 + WLC1 + LAP1/LAP2) et ajoutez un serveur **SRV-RADIUS** (Server-PT) sur DSW1 G1/0/11, VLAN 99, IP 192.168.99.50/24, GW 192.168.99.1.

## 🎯 Objectifs
- Comprendre 802.1X : **supplicant** (client) ↔ **authenticator** (WLC) ↔ **authentication server** (RADIUS).
- Passer le SSID STAFF de WPA2-PSK à **WPA2-Enterprise** : chaque utilisateur a ses propres identifiants.
- Garder GUEST en WPA2-PSK (ou WPA3-SAE en production).

## 🛠️ Tâches
1. SRV-RADIUS → *Services → AAA* : On.
   - Network configuration : Client Name `WLC1`, Client IP **192.168.99.10**, Secret `RadiusKey123`, Type **Radius**.
   - User setup : `alice` / `Alice2026!`, `bob` / `Bob2026!`.
2. GUI WLC → *Security → AAA → RADIUS → Authentication → New* : Server IP 192.168.99.50, Shared secret `RadiusKey123`, port 1812, Status Enabled.
3. *WLANs → STAFF → Security* :
   - Layer 2 : WPA2, AES, **Auth Key Mgmt = 802.1X** (décocher PSK).
   - *AAA Servers* : Authentication server 1 = 192.168.99.50.
4. Laptop1 → *PC Wireless* (ou *Config → Wireless0*) : SSID `NetCorp-Staff`, **WPA2 (Enterprise)**, user `alice`, password `Alice2026!`, chiffrement AES, DHCP.
5. Testez avec un mauvais mot de passe → pas d'association. Puis avec `bob`.
6. GUI WLC *Monitor → Clients* : le client apparaît avec le nom d'utilisateur.

## ✅ Vérifications
- Laptop1 obtient une IP 192.168.40.x uniquement avec des identifiants valides.
- SRV-RADIUS : la requête est visible (mode Simulation, filtre RADIUS : UDP 1812).

## 🧠 Comparatif sécurité Wi-Fi
| | WEP | WPA | WPA2 | WPA3 |
|---|---|---|---|---|
| Chiffrement | RC4 | TKIP (RC4) | **AES-CCMP** | **AES-GCMP** (192 bits en Enterprise) |
| Personnel | clé statique | PSK | PSK | **SAE** (résiste au dictionnaire hors-ligne, forward secrecy) |
| Entreprise | — | 802.1X | 802.1X | 802.1X |
| PMF (protection des trames de gestion) | ❌ | ❌ | optionnel | **obligatoire** |
| Statut | ❌ cassé | ❌ obsolète | ✅ standard | ✅ recommandé |

Méthodes EAP courantes : EAP-TLS (certificats des deux côtés, le plus sûr), PEAP (tunnel TLS + MSCHAPv2), EAP-FAST (Cisco, PAC), LEAP (obsolète).
