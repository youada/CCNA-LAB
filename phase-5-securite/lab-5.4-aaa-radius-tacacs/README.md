# Lab 5.4 — AAA avec RADIUS et TACACS+

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 1 h 30 · **Blueprint** 2.8, 5.8

Topologie : **Services**. Serveur AAA = **SRV-NMS (10.10.30.30)**.

## 🎯 Objectifs
- Distinguer Authentication / Authorization / Accounting.
- Centraliser l'authentification des administrateurs : **TACACS+** pour R1-EDGE, **RADIUS** pour DSW1 et ASW1.
- Garder un **fallback local** si le serveur est injoignable.

## 🛠️ Tâches
### A. Serveur AAA (SRV-NMS → Services → AAA → On)
| Client Name | Client IP | Secret | Server Type |
|---|---|---|---|
| R1-EDGE | 10.255.255.1 | `TacacsKey123` | Tacacs |
| DSW1 | 10.10.30.1 | `RadiusKey123` | Radius |
| ASW1 | 10.10.99.251 | `RadiusKey123` | Radius |

> L'IP client doit être l'IP **source** des paquets envoyés par l'équipement vers le serveur (interface de sortie). Pour DSW1 c'est l'SVI VLAN 30 ; pour R1-EDGE l'interface G0/0/0.

Utilisateurs (*User Setup*) : `netadmin` / `NetAdmin123!` · `helpdesk` / `Help123!`.

### B. R1-EDGE — TACACS+
1. `aaa new-model` (⚠️ active immédiatement AAA : ayez un utilisateur local AVANT !).
2. `tacacs-server host 10.10.30.30 key TacacsKey123`.
3. `aaa authentication login default group tacacs+ local`.
4. `aaa authorization exec default group tacacs+ local` (bonus).
5. `aaa accounting exec default start-stop group tacacs+` (bonus, selon support PT).

### C. DSW1 / ASW1 — RADIUS
1. `aaa new-model`, `radius-server host 10.10.30.30 key RadiusKey123` (syntaxe IOS récente : `radius server SRV-NMS` / `address ipv4 10.10.30.30 auth-port 1812 acct-port 1813` / `key RadiusKey123`).
2. `aaa authentication login default group radius local`.

### D. Tests
1. PC-ADMIN → `ssh -l netadmin 10.10.99.251` ✅ (compte du serveur).
2. `ssh -l admin ...` (compte local) → ❌ tant que le serveur répond (le fallback local n'est utilisé **que si le serveur est injoignable**, pas en cas de refus).
3. Éteignez le service AAA → `ssh -l admin` ✅ (fallback local).

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show running-config \| section aaa` | méthodes configurées |
| `show aaa servers` / `show tacacs` | état du serveur (selon support PT) |
| `debug aaa authentication` | succès/échec des requêtes |

## 🧠 RADIUS vs TACACS+
| | RADIUS | TACACS+ |
|---|---|---|
| Standard | Ouvert (RFC 2865) | Cisco |
| Transport | **UDP 1812/1813** (1645/1646 anciens) | **TCP 49** |
| Chiffrement | mot de passe uniquement | **paquet entier** |
| AAA | authentification + autorisation combinées | **séparées** (contrôle fin des commandes) |
| Usage typique | accès réseau (802.1X, VPN, Wi-Fi) | administration des équipements |
