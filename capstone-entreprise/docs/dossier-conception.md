# Dossier de conception — NetCorp

## 1. Architecture
- **Collapsed core (2-tiers)** : adapté à un campus d'une seule bâtisse (~150 utilisateurs). Un 3-tiers ajouterait coût et complexité sans bénéfice. Évolutif : un cœur dédié peut être ajouté plus tard.
- **Double attachement** des switches d'accès aux deux distributions : pas de point unique de défaillance au niveau accès/distribution.

## 2. Couche 2
- **Rapid PVST+** : convergence < 1 s ; root VLAN 10/30/99 = DSW1, VLAN 20/40/41 = DSW2 → **alignement STP/HSRP** pour éviter que le trafic traverse inutilement Po1.
- **Po1 LACP** (standard IEEE, négociation et détection d'erreur) entre distributions : bande passante et redondance pour le trafic inter-distribution et HSRP.
- VLAN natif 999 inutilisé + `nonegotiate` → protection contre le VLAN hopping.

## 3. Couche 3
- **HSRPv2** avec load-sharing par VLAN et **tracking** de l'uplink ; `preempt` pour retrouver la répartition nominale.
- **OSPF** sur un VLAN de transit multi-accès (900) : un seul port routé disponible sur HQ-R1 vers la distribution → les deux DSW partagent ce segment ; HQ-R1 forcé **DR** (priorité 255). SVI utilisateurs **passives**.
- Référence de bande passante 10 000 Mb/s pour différencier 1G/10G.
- IPv6 en statique (OSPFv3 hors programme CCNA) ; routes flottantes vers DSW2 en secours.

## 4. Services
- DHCP centralisé sur HQ-R1 + `ip helper-address` sur les deux DSW (fonctionne même en cas de panne d'une distribution).
- NTP/Syslog/TFTP sur SRV-SYS : horodatage cohérent des journaux (indispensable pour l'analyse d'incident).

## 5. Sécurité (défense en profondeur)
| Couche | Mesures |
|---|---|
| Périmètre | ACL `OUTSIDE-IN` (seulement HTTP vers la DMZ, retours de session, VPN), NAT |
| DMZ | ACL `DMZ-IN` : la DMZ ne peut pas initier vers l'interne |
| Invités | ACL `GUEST-IN` : Internet uniquement |
| Accès | port-security, DHCP snooping, DAI, BPDU Guard, ports inutilisés désactivés |
| Administration | SSH v2, ACL VTY (VLAN 99 seulement), AAA TACACS+/RADIUS + fallback local, `login block-for`, secrets scrypt/MD5 |
| Wi-Fi | WPA2-Enterprise (802.1X/RADIUS) pour le personnel |
| Agence | VPN IPsec AES-256/SHA, DH group 5 |

## 6. Limites connues & évolutions
- HQ-R1 = point unique de défaillance (routeur et lien Internet uniques), et il n'est raccordé physiquement qu'à HQ-DSW1 (DSW2 l'atteint via Po1/VLAN 900) → évolution : 2ᵉ routeur de bordure relié à DSW2 + 2ᵉ FAI + IP SLA. Le tracking HSRP de DSW1 surveille G1/0/24 pour cette raison.
- L'agence n'a pas d'IPv6 (VPN IPv4) → évolution : GRE over IPsec ou VTI pour transporter IPv6 et OSPF.
- Pas de pare-feu dédié (ACL sans état) → évolution : NGFW (ASA/Firepower) en bordure.
- Monitoring : SNMPv2c en lab → SNMPv3 authPriv en production.
