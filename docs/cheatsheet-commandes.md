# 📋 Cheat-sheet IOS — CCNA

## Base
```
enable / configure terminal / end / exit
hostname R1
no ip domain-lookup
enable secret class
service password-encryption
banner motd #Acces autorise uniquement#
line console 0 / password cisco / login / logging synchronous / exec-timeout 10 0
line vty 0 15 / transport input ssh / login local
copy running-config startup-config   (ou: write memory)
show running-config | section ospf
show running-config | include hostname
show version / show flash / reload
```

## Interfaces
```
interface g0/0/0
 description TO-R2
 ip address 10.255.255.1 255.255.255.252
 ipv6 address 2001:db8:acad:ff::1/64
 ipv6 address fe80::1 link-local
 no shutdown
interface range f0/1 - 24
show ip interface brief / show ipv6 interface brief / show interfaces status
```

## VLAN & Trunk
```
vlan 10 / name USERS
interface f0/1 / switchport mode access / switchport access vlan 10 / switchport voice vlan 20
interface g0/1 / switchport mode trunk / switchport trunk native vlan 999
 switchport trunk allowed vlan 10,20,30,99 / switchport nonegotiate
show vlan brief / show interfaces trunk / show interfaces f0/1 switchport
```

## Inter-VLAN
```
! ROAS
interface g0/0/1.10 / encapsulation dot1Q 10 / ip address 10.10.10.1 255.255.255.0
! Switch L3
ip routing / interface vlan 10 / ip address 10.10.10.1 255.255.255.0 / no shutdown
interface g1/0/1 / no switchport / ip address 10.255.255.2 255.255.255.252
```

## STP
```
spanning-tree mode rapid-pvst
spanning-tree vlan 10,20 root primary   | spanning-tree vlan 10 priority 4096
spanning-tree portfast default / spanning-tree bpduguard default
interface f0/1 / spanning-tree portfast / spanning-tree bpduguard enable
interface g0/1 / spanning-tree guard root
show spanning-tree / show spanning-tree vlan 10 / show spanning-tree summary
```

## EtherChannel
```
interface range g0/1-2 / channel-group 1 mode active     (LACP: active/passive)
                                       mode desirable   (PAgP: desirable/auto)
                                       mode on          (statique)
interface port-channel 1 / switchport mode trunk
port-channel load-balance src-dst-ip
show etherchannel summary / show etherchannel port-channel
```

## CDP / LLDP
```
cdp run / no cdp enable (interface) / lldp run / lldp transmit / lldp receive
show cdp neighbors detail / show lldp neighbors detail
```

## Routage statique
```
ip route 10.20.0.0 255.255.0.0 10.255.255.2
ip route 0.0.0.0 0.0.0.0 203.0.113.1
ip route 0.0.0.0 0.0.0.0 10.255.255.6 10        ! route flottante (AD 10)
ipv6 unicast-routing
ipv6 route 2001:db8:acad:20::/64 2001:db8:acad:ff::2
ipv6 route ::/0 g0/0/0 fe80::2
show ip route / show ip route static / show ipv6 route
```

## OSPFv2
```
router ospf 1
 router-id 1.1.1.1
 network 10.10.10.0 0.0.0.255 area 0
 passive-interface g0/0/1    | passive-interface default + no passive-interface g0/0/0
 default-information originate
 auto-cost reference-bandwidth 10000
interface g0/0/0 / ip ospf 1 area 0 / ip ospf cost 10 / ip ospf priority 255
 ip ospf network point-to-point / ip ospf hello-interval 5 / ip ospf dead-interval 20
clear ip ospf process
show ip ospf neighbor / show ip ospf interface brief / show ip protocols / show ip ospf database
```

## HSRP
```
interface vlan 10
 standby version 2
 standby 10 ip 10.10.10.1
 standby 10 priority 110
 standby 10 preempt
 standby 10 track g1/0/1 20
show standby brief
```

## DHCP
```
ip dhcp excluded-address 10.10.10.1 10.10.10.49
ip dhcp pool USERS
 network 10.10.10.0 255.255.255.0
 default-router 10.10.10.1
 dns-server 10.10.30.10
 domain-name netcorp.local
interface g0/0/1 / ip helper-address 10.10.30.10
interface g0/0/0 / ip address dhcp
show ip dhcp binding / show ip dhcp pool / show ip dhcp conflict
```

## NAT
```
interface g0/0/1 / ip nat inside   |   interface g0/0/0 / ip nat outside
ip nat inside source static 172.16.0.10 198.51.100.10
access-list 1 permit 10.10.0.0 0.0.255.255
ip nat pool PUB 198.51.100.20 198.51.100.30 netmask 255.255.255.0
ip nat inside source list 1 pool PUB
ip nat inside source list 1 interface g0/0/0 overload     ! PAT
show ip nat translations / show ip nat statistics / clear ip nat translation *
```

## NTP / Syslog / SNMP
```
ntp server 10.10.30.20 / ntp master 3 / clock timezone CET 1
service timestamps log datetime msec
logging host 10.10.30.30 / logging trap warnings     (0 emerg ... 7 debug)
snmp-server community NetCorpRO ro / snmp-server community NetCorpRW rw
snmp-server location HQ / snmp-server contact noc@netcorp.local
show ntp status / show ntp associations / show logging
```

## SSH
```
ip domain-name netcorp.local
username admin privilege 15 secret Cisco123!
crypto key generate rsa general-keys modulus 2048
ip ssh version 2
line vty 0 15 / transport input ssh / login local
show ip ssh / show ssh
```

## ACL
```
access-list 10 permit 10.10.99.0 0.0.0.255           ! standard (1-99, 1300-1999)
access-list 100 deny tcp 10.10.10.0 0.0.0.255 host 10.10.30.10 eq 21   ! étendue (100-199)
ip access-list extended USERS-IN
 10 permit tcp 10.10.10.0 0.0.0.255 any eq 80
 20 deny ip any any log
interface g0/0/1 / ip access-group USERS-IN in
line vty 0 15 / access-class 10 in
show access-lists / show ip interface g0/0/1
```

## Sécurité L2
```
interface f0/1
 switchport port-security
 switchport port-security maximum 2
 switchport port-security mac-address sticky
 switchport port-security violation restrict    (protect / restrict / shutdown)
errdisable recovery cause psecure-violation
ip dhcp snooping / ip dhcp snooping vlan 10,20 / no ip dhcp snooping information option
interface g0/1 / ip dhcp snooping trust
interface f0/1 / ip dhcp snooping limit rate 10
ip arp inspection vlan 10,20 / interface g0/1 / ip arp inspection trust
show port-security / show port-security interface f0/1 / show ip dhcp snooping binding
```

## AAA
```
aaa new-model
radius server SRV-AAA / address ipv4 10.10.30.40 auth-port 1812 acct-port 1813 / key RadiusKey123
tacacs-server host 10.10.30.40 key RadiusKey123
aaa authentication login default group radius local
aaa authorization exec default group radius local
```

## IPsec site-à-site
```
crypto isakmp policy 10 / encr aes 256 / hash sha / authentication pre-share / group 5 / lifetime 86400
crypto isakmp key VpnKey2026! address 203.0.113.6
crypto ipsec transform-set TS esp-aes 256 esp-sha-hmac
access-list 110 permit ip 10.10.0.0 0.0.255.255 10.20.0.0 0.0.255.255
crypto map VPN 10 ipsec-isakmp / set peer 203.0.113.6 / set transform-set TS / match address 110
interface g0/0/0 / crypto map VPN
show crypto isakmp sa / show crypto ipsec sa
```

## Distances administratives à connaître par cœur
| Source | AD |
|---|---|
| Connectée | 0 |
| Statique | 1 |
| eBGP | 20 |
| EIGRP interne | 90 |
| OSPF | 110 |
| IS-IS | 115 |
| RIP | 120 |
| EIGRP externe | 170 |
| iBGP | 200 |
| Inutilisable | 255 |
