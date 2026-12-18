# Lab 5.3 — Sécurité de couche 2 : port-security, DHCP snooping, DAI

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 2 h · **Blueprint** 5.7 (+ 2.5 BPDU Guard en révision)

Topologie : **Services**, on travaille sur **ASW1**. Ajoutez :
- `PC-PIRATE` (Laptop) sur ASW1 Fa0/3, VLAN 10.
- `ROGUE-DHCP` (Server-PT) sur ASW1 Fa0/4, VLAN 10, adresse 10.10.10.200/24, service DHCP **On** avec un pool malveillant : gateway 10.10.10.200, DNS 10.10.10.200, start 10.10.10.100.

## 🎯 Objectifs
- Limiter le nombre de MAC par port, apprendre les MAC en *sticky*, choisir le mode de violation.
- Bloquer un serveur DHCP pirate avec **DHCP snooping**.
- Empêcher l'ARP spoofing avec **Dynamic ARP Inspection** (s'appuie sur la table de snooping).
- Appliquer les bonnes pratiques : ports inutilisés désactivés, VLAN natif dédié, DTP désactivé.

## 🛠️ Tâches
### A. Attaque DHCP pirate (avant protection)
1. Sur PC1 : `ipconfig /release` + `/renew` plusieurs fois. Quelle passerelle reçoit-il ? Parfois 10.10.10.200 → **attaque MITM réussie** 😱.

### B. DHCP snooping
1. `ip dhcp snooping`, `ip dhcp snooping vlan 10,20`.
2. Uplink G0/1 (vers DSW1, vers le vrai serveur) : `ip dhcp snooping trust`. Tous les autres ports sont *untrusted* par défaut.
3. `no ip dhcp snooping information option` (sinon l'option 82 insérée par ASW1 avec giaddr 0.0.0.0 fait rejeter les requêtes par le relais DSW1).
4. Ports d'accès : `ip dhcp snooping limit rate 10` (anti-DHCP starvation).
5. PC1 → `/renew` : passerelle toujours 10.10.10.1 ✅. `show ip dhcp snooping binding`.

### C. Dynamic ARP Inspection
1. `ip arp inspection vlan 10,20` ; uplink G0/1 : `ip arp inspection trust`.
2. Les hôtes **en IP statique** (PC-ADMIN sur VLAN 99 non inspecté ici) n'ont pas d'entrée dans la table de snooping : pour un hôte statique dans un VLAN inspecté, il faudrait une `arp access-list`.
3. Bonus : `ip arp inspection validate src-mac dst-mac ip`.

### D. Port-security
1. Fa0/1-2 (PC1, PC2) : `switchport port-security`, `maximum 2`, `mac-address sticky`, `violation restrict`.
2. Fa0/3 (PC-PIRATE) : `maximum 1`, `violation shutdown`. Échangez le câble de PC-PIRATE avec celui de PC2 (ou changez la MAC de PC-PIRATE dans *Config*) → violation → port `err-disabled`.
3. Récupération : `shutdown` / `no shutdown`, ou `errdisable recovery cause psecure-violation` + `errdisable recovery interval 30`.
4. Fa0/4 (ROGUE-DHCP) : désactivez le port à la fin du lab.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ip dhcp snooping` | VLAN 10,20 activés, G0/1 `trusted yes` |
| `show ip dhcp snooping binding` | MAC/IP/VLAN/port des clients DHCP |
| `show ip arp inspection vlan 10` | `Enabled / Active` |
| `show port-security` | ports, MaxSecureAddr, CurrentAddr, SecurityViolation, action |
| `show port-security interface fa0/3` | `Secure-shutdown` après violation |
| `show interfaces status err-disabled` | Fa0/3 err-disabled |
| `show running-config interface fa0/1` | `switchport port-security mac-address sticky 00xx.xxxx.xxxx` |

## 🧠 Modes de violation
| Mode | Trames violatrices | Log/SNMP | Compteur violation | Port |
|---|---|---|---|---|
| **protect** | jetées | ❌ | ❌ | reste up |
| **restrict** | jetées | ✅ | ✅ | reste up |
| **shutdown** (défaut) | jetées | ✅ | ✅ | **err-disabled** |

## 🧠 Autres attaques L2 et contre-mesures
| Attaque | Contre-mesure |
|---|---|
| MAC flooding (saturation de la table CAM) | port-security |
| DHCP starvation / rogue DHCP | DHCP snooping (+ rate limit) |
| ARP spoofing / poisoning | DAI |
| VLAN hopping (switch spoofing) | `switchport mode access` + `nonegotiate` |
| VLAN hopping (double tagging) | VLAN natif inutilisé |
| Usurpation de root STP | BPDU Guard, Root Guard |
| IP spoofing | IP Source Guard (`ip verify source`) |
