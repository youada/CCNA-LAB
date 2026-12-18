# Serveurs, WLC, contrôleur et clients — Capstone NetCorp

## Serveurs (Desktop → IP Configuration : statique, GW 10.10.30.1, DNS 10.10.30.10)
| Serveur | IP | IPv6 | Services à activer |
|---|---|---|---|
| SRV-DNS | 10.10.30.10/24 | 2001:db8:acad:30::10/64 (GW fe80::d1) | **DNS** : `www.internet.com` A 8.8.8.8 · `web.netcorp.local` A 172.16.0.10 · `sys.netcorp.local` A 10.10.30.20 · `aaa.netcorp.local` A 10.10.30.30 · `ftp.netcorp.local` A 10.10.30.40 |
| SRV-SYS | 10.10.30.20/24 | — | **NTP**, **SYSLOG**, **TFTP** |
| SRV-AAA | 10.10.30.30/24 | — | **AAA** (voir ci-dessous) |
| SRV-FTP | 10.10.30.40/24 | — | **FTP** (user `cisco`/`cisco`, RW) |
| SRV-WEB (DMZ) | 172.16.0.10/24, GW 172.16.0.1 | — | **HTTP** (personnalisez `index.html` : "NetCorp – site public") |
| SRV-INTERNET | 8.8.8.8/24, GW 8.8.8.1 | 2001:4860:4860::8888/64 | HTTP, DNS (`www.internet.com` → 8.8.8.8, `www.netcorp.com` → 198.51.100.10) |

> Désactivez le service DHCP par défaut de tous les serveurs.

## SRV-AAA (Services → AAA → On)
| Client Name | Client IP (IP source vers 10.10.30.30) | Secret | Type |
|---|---|---|---|
| HQ-R1 | 10.255.255.1 | TacacsKey123 | Tacacs |
| BR-R1 | 10.20.99.1 (`ip tacacs source-interface G0/0/1.199`, trafic via le VPN) | TacacsKey123 | Tacacs |
| HQ-DSW1 | 10.10.30.2 | RadiusKey123 | Radius |
| HQ-DSW2 | 10.10.30.3 | RadiusKey123 | Radius |
| HQ-ASW1 | 10.10.99.251 | RadiusKey123 | Radius |
| HQ-ASW2 | 10.10.99.252 | RadiusKey123 | Radius |
| WLC1 | 10.10.99.10 | RadiusKey123 | Radius |

Utilisateurs : `netadmin` / `NetAdmin123!` (admin réseau) · `alice` / `Alice2026!` · `bob` / `Bob2026!` (Wi-Fi STAFF).

## WLC1 (WLC-2504)
- Management : 10.10.99.10/24, GW 10.10.99.1, port 1, VLAN untagged (natif 99 sur DSW2 G1/0/10).
- Interfaces dynamiques : `staff` VLAN 40 = 10.10.40.10/24 GW .1 DHCP 10.255.255.1 · `guest` VLAN 41 = 10.10.41.10/24 GW .1 DHCP 10.255.255.1.
- RADIUS : 10.10.30.30, secret `RadiusKey123`, port 1812.
- WLAN 1 `NetCorp-Staff` → interface staff, **WPA2 AES 802.1X**, serveur AAA 10.10.30.30.
- WLAN 2 `NetCorp-Guest` → interface guest, **WPA2 AES PSK** `Guest2026!`, QoS Bronze.
- LAP1 (DSW1 G1/0/11) et LAP2 (DSW2 G1/0/11) : DHCP VLAN 99 (pool MGMT-AP sur HQ-R1), découverte CAPWAP par broadcast.

## NET-CTRL
10.10.99.254/24, GW 10.10.99.1 · compte `cisco` / `cisco123!` · credential CLI `admin` / `Cisco12345!` · découverte CDP depuis 10.10.99.2.
⚠️ Avec AAA, le contrôleur se connecte en SSH : soit utilisez `netadmin`, soit le compte local si le serveur AAA est injoignable.

## Clients
| Client | Raccordement | Adressage |
|---|---|---|
| PC1 | HQ-ASW1 Fa0/1 | DHCP (VLAN 10) + IPv6 SLAAC |
| IP-PHONE1 (+PC2 sur son port) | HQ-ASW1 Fa0/2 | DHCP VLAN 20 / VLAN 10 |
| PC3 | HQ-ASW2 Fa0/1 | DHCP |
| PC-ADMIN | HQ-ASW2 Fa0/24 | 10.10.99.20/24 GW .1 |
| Laptop-STAFF | Wi-Fi NetCorp-Staff (alice) | DHCP VLAN 40 |
| Smartphone-GUEST | Wi-Fi NetCorp-Guest | DHCP VLAN 41 |
| PC-BR1, PC-BR2 | BR-ASW1 Fa0/1-2 | DHCP VLAN 110 |
