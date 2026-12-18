# Phase 4 — Services IP 🟡→🟠

Domaine CCNA **4.0 IP Services (10 %)**.

| Lab | Titre | Durée |
|---|---|---|
| [base](base/) | Construction de la topologie "Services" commune | 1 h 30 |
| [4.1](lab-4.1-dhcp-relais/) | DHCP serveur IOS, serveur dédié, relais, client DHCP, DHCPv6 | 1 h 30 |
| [4.2](lab-4.2-nat-pat/) | NAT statique, dynamique, PAT | 1 h 30 |
| [4.3](lab-4.3-ntp-dns-syslog/) | NTP, DNS, Syslog | 1 h 30 |
| [4.4](lab-4.4-snmp/) | SNMP v2c (et v3 en concept) | 1 h |
| [4.5](lab-4.5-ssh-tftp-ftp/) | SSH, sauvegarde/restauration via TFTP/FTP, mise à jour IOS | 1 h 30 |
| [4.6](lab-4.6-qos/) | QoS : classification, marquage DSCP, files, policing/shaping | 1 h 30 |

## 🗺️ Topologie "Services" (commune à toute la phase)
```
                         [SRV-EXT]  8.8.8.8/24  (Web + DNS public)
                             │ Fa0
                             │ G0/0/1 8.8.8.1/24
                          [ISP] 
                             │ G0/0/0 203.0.113.1/30
                             │
                             │ G0/0/1 203.0.113.2/30  (outside)
      SW-DMZ ── G0/0/2 ── [R1-EDGE]
   SRV-DMZ 172.16.0.10    172.16.0.1/24      │ G0/0/0 10.255.255.1/30 (inside)
                                             │
                                             │ G1/0/24 10.255.255.2/30
                                        [DSW1 3650]  ip routing, SVI V10/20/30/99
                              G1/0/1 trunk │      │ G1/0/2..5 (VLAN 30)
                                        [ASW1]   SRV-DNS  SRV-LOG  SRV-NMS  SRV-FTP
                         Fa0/1 PC1  Fa0/2 PC2 (V10)   Fa0/11 PC3 (V20)   Fa0/24 PC-ADMIN (V99)
```

## 📒 Plan d'adressage
| Réseau | Sous-réseau | Passerelle |
|---|---|---|
| VLAN 10 USERS | 10.10.10.0/24 | 10.10.10.1 (DSW1) |
| VLAN 20 STAFF | 10.10.20.0/24 | 10.10.20.1 (DSW1) |
| VLAN 30 SERVERS | 10.10.30.0/24 | 10.10.30.1 (DSW1) |
| VLAN 99 MGMT | 10.10.99.0/24 | 10.10.99.1 (DSW1) |
| DMZ | 172.16.0.0/24 | 172.16.0.1 (R1) |
| R1 ↔ DSW1 | 10.255.255.0/30 | |
| R1 ↔ ISP | 203.0.113.0/30 | |
| Internet | 8.8.8.0/24 | 8.8.8.1 (ISP) |
| Pool NAT public | 198.51.100.0/24 (routé par l'ISP vers R1) | |

| Serveur | IP | Services |
|---|---|---|
| SRV-DNS | 10.10.30.10 | DNS interne, DHCP (pour VLAN 20) |
| SRV-LOG | 10.10.30.20 | NTP, Syslog |
| SRV-NMS | 10.10.30.30 | (station SNMP : utilisez PC-ADMIN *MIB Browser*) / AAA plus tard |
| SRV-FTP | 10.10.30.40 | FTP, TFTP |
| SRV-DMZ | 172.16.0.10 | HTTP (site web public de l'entreprise) |
| SRV-EXT | 8.8.8.8 | HTTP + DNS "Internet" |
| ASW1 | 10.10.99.251 | |
| PC-ADMIN | 10.10.99.10 | |
