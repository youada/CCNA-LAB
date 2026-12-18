# Plan de tests / recette — NetCorp

Copiez ce fichier en `rapport-tests.md`, remplissez la colonne **Résultat** et ajoutez une capture par test dans `../images/`.

| ID | Domaine | Test | Commande / action | Attendu | Résultat |
|---|---|---|---|---|---|
| T01 | L2 | VLAN présents | `show vlan brief` (DSW1/2, ASW1/2) | 10,20,30,40,41,99,666,900,999 | |
| T02 | L2 | Trunks | `show interfaces trunk` | natif 999, mode on | |
| T03 | L2 | EtherChannel | `show etherchannel summary` | Po1(SU) LACP, 2 membres (P) | |
| T04 | L2 | STP root | `show spanning-tree root` | V10/30/99 = DSW1, V20/40/41 = DSW2 | |
| T05 | L3 | HSRP | `show standby brief` | Active selon plan, preempt | |
| T06 | L3 | Bascule HSRP | `shutdown` de `interface Vlan10` sur DSW1 pendant PC1 `ping -t 8.8.8.8` | DSW2 Active V10, ≤ 3 pertes, trafic via Po1 | |
| T07 | L3 | OSPF | `show ip ospf neighbor` (HQ-R1) | DSW1 FULL/BDR, DSW2 FULL/DROTHER | |
| T08 | L3 | Route par défaut | `show ip route` (DSW1) | `O*E2 0.0.0.0/0` | |
| T09 | IPv6 | Dual-stack | PC1 `ping 2001:4860:4860::8888` | ✅ | |
| T10 | Services | DHCP | PC1 `ipconfig /renew` | 10.10.10.50+ , GW .1, DNS 10.10.30.10 | |
| T11 | Services | DNS | PC1 `nslookup www.internet.com` | 8.8.8.8 | |
| T12 | Services | NTP | `show ntp status` | synchronized | |
| T13 | Services | Syslog | shut/no shut d'un port | message visible sur SRV-SYS | |
| T14 | Services | SNMP | MIB Browser depuis PC-ADMIN | sysName lu | |
| T15 | Services | Sauvegarde | `copy run tftp:` | fichier présent sur SRV-SYS | |
| T16 | NAT | PAT | PC1 → `http://8.8.8.8` + `show ip nat translations` | traduction vers 203.0.113.2 | |
| T17 | NAT | DMZ publiée | SRV-INTERNET → `http://198.51.100.10` | page SRV-WEB | |
| T18 | Sécurité | Périmètre | SRV-INTERNET → `ping 203.0.113.2` / telnet | ❌ bloqué, compteur deny | |
| T19 | Sécurité | DMZ → interne | SRV-WEB → `ping 10.10.10.50` | ❌ | |
| T20 | Sécurité | SSH + AAA | PC-ADMIN `ssh -l netadmin 10.10.99.2` | ✅ via TACACS+/RADIUS | |
| T21 | Sécurité | ACL VTY | PC1 `ssh 10.10.99.2` | ❌ | |
| T22 | Sécurité | Port-security | brancher un PC inconnu sur ASW1 Fa0/1 | violation restrict | |
| T23 | Sécurité | DHCP snooping | serveur DHCP pirate sur ASW2 | ignoré | |
| T24 | VPN | IPsec | PC-BR1 → `ping 10.10.30.10` + `show crypto ipsec sa` | ✅ encaps/decaps | |
| T25 | VPN | Exemption NAT | `show ip nat translations` | pas de 10.20 ↔ 10.10 | |
| T26 | Wi-Fi | STAFF 802.1X | Laptop `alice` | IP 10.10.40.x | |
| T27 | Wi-Fi | GUEST isolé | Smartphone → `ping 10.10.30.10` / `http://8.8.8.8` | ❌ / ✅ | |
| T28 | SDN | API REST | `pt_controller_client.py` | inventaire affiché | |
