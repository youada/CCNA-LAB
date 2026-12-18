# Lab 4.4 — SNMP

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 1 h · **Blueprint** 4.4

Topologie : **Services**.

## 🎯 Objectifs
- Comprendre manager / agent / MIB / OID et les opérations Get, Set, Trap, Inform.
- Configurer SNMPv2c en lecture seule et lecture-écriture, restreint par ACL.
- Interroger un équipement avec le **MIB Browser** de Packet Tracer.
- Connaître les apports de SNMPv3 (authentification + chiffrement).

## 🛠️ Tâches
1. Sur R1-EDGE et DSW1 :
   - `snmp-server community NetCorpRO RO SNMP-MGMT`
   - `snmp-server community NetCorpRW RW SNMP-MGMT`
   - ACL standard `SNMP-MGMT` : autoriser uniquement 10.10.99.0/24.
   - `snmp-server location Datacenter-HQ`, `snmp-server contact noc@netcorp.local`.
   - Traps : `snmp-server host 10.10.99.10 version 2c NetCorpRO` et `snmp-server enable traps` (si supporté).
2. PC-ADMIN → *Desktop → MIB Browser* → *Advanced* : adresse 10.255.255.1 (R1-EDGE), read community `NetCorpRO`, write `NetCorpRW`, version v2c.
3. Opération **Get** sur `.iso.org.dod.internet.mgmt.mib-2.system.sysName` et `sysLocation` → valeurs ?
4. Opération **Set** sur `sysName` → `R1-EDGE-SNMP`. Vérifiez le hostname dans la CLI ! Remettez `R1-EDGE`.
5. Depuis PC1 (VLAN 10) : la même requête échoue → l'ACL fonctionne.
6. Bonus (concept) : lisez la solution SNMPv3 (`snmp-server group ... v3 priv`).

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show snmp community` | NetCorpRO, NetCorpRW avec ACL |
| `show snmp` | compteurs de paquets SNMP |
| MIB Browser | sysName = R1-EDGE, sysLocation = Datacenter-HQ |

## 🧠 Questions d'examen
| Version | Sécurité |
|---|---|
| v1 / v2c | communauté en clair (v2c ajoute GetBulk et Inform) |
| v3 noAuthNoPriv | nom d'utilisateur |
| v3 authNoPriv | + authentification HMAC (SHA/MD5) |
| v3 **authPriv** | + chiffrement (AES/DES) ✅ recommandé |

Ports : UDP **161** (agent, requêtes), UDP **162** (manager, traps/informs). Trap = sans accusé ; Inform = avec accusé.
