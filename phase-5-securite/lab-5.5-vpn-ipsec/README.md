# Lab 5.5 — VPN IPsec site-à-site

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 2 h · **Blueprint** 5.5

## 🎯 Objectifs
- Comprendre IPsec : IKE phase 1 (ISAKMP SA) / phase 2 (IPsec SA), ESP vs AH, mode tunnel vs transport.
- Relier l'agence au siège à travers "Internet" avec un tunnel chiffré.
- Gérer l'interaction **NAT ↔ VPN** (exemption de NAT) et **ACL ↔ VPN**.

## 🗺️ Topologie (ajout à la topologie Services)
```
 [HQ : R1-EDGE] G0/0/1 203.0.113.2 ──── [ISP] ──── G0/0/2 203.0.113.5 
                                                        │ 203.0.113.4/30
                                                        │ G0/0/1 203.0.113.6
                                                     [BR-R]  (ISR4331 ou 2911)
                                                        │ G0/0/0 10.20.10.1/24
                                                     SW-BR ─ PC-BR 10.20.10.10/24
              ═══════════ tunnel IPsec 10.10.0.0/16 ⇄ 10.20.0.0/16 ═══════════
```
- ISP : ajoutez G0/0/2 = 203.0.113.5/30.
- BR-R : G0/0/1 = 203.0.113.6/30, G0/0/0 = 10.20.10.1/24, `ip route 0.0.0.0 0.0.0.0 203.0.113.5`, PAT pour son LAN.

> 🔑 **Licence** : si la commande `crypto isakmp` n'existe pas, activez le package sécurité puis redémarrez :
> 2911 : `license boot module c2900 technology-package securityk9` · ISR4331 : `license boot level securityk9` (selon version PT) → `yes` → `copy run start` → `reload`. Vérifiez avec `show version` / `show license`.

## 📋 Paramètres du tunnel (identiques des deux côtés)
| Paramètre | Valeur |
|---|---|
| IKE phase 1 (ISAKMP policy 10) | AES 256, SHA, pre-share, DH group 5, lifetime 86400 |
| Clé pré-partagée | `VpnKey2026!` |
| Transform-set `TS-AES` | `esp-aes 256 esp-sha-hmac` (mode tunnel) |
| Trafic intéressant (ACL 110) | HQ : `10.10.0.0/16 → 10.20.0.0/16` · BR : l'inverse (miroir) |
| Crypto map | `VPN-MAP 10`, appliquée sur l'interface publique |

## 🛠️ Tâches
1. Construisez l'agence, vérifiez que BR-R ping 203.0.113.2.
2. Configurez ISAKMP policy, clé, transform-set, ACL 110, crypto-map sur R1-EDGE et BR-R.
3. **Exemption de NAT** : sur R1-EDGE, remplacez les ACL de NAT standard par des ACL **étendues** qui **refusent** 10.10.0.0/16 → 10.20.0.0/16 avant d'autoriser le reste (sinon le trafic serait NATé avant d'être chiffré et ne correspondrait plus à l'ACL 110). Faites de même sur BR-R.
4. **ACL périmètre** (lab 5.2) : ajoutez dans `OUTSIDE-IN` : `permit udp host 203.0.113.6 host 203.0.113.2 eq isakmp`, `permit esp host 203.0.113.6 host 203.0.113.2`, et `permit ip 10.20.0.0 0.0.255.255 10.10.0.0 0.0.255.255` (trafic déchiffré).
5. PC-BR → `ping 10.10.30.10` (le 1er ping peut échouer pendant la négociation IKE).
6. Mode Simulation : observez que l'ISP ne voit que des paquets **ESP** entre 203.0.113.2 et 203.0.113.6.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show crypto isakmp sa` | `QM_IDLE` (phase 1 établie) |
| `show crypto ipsec sa` | `#pkts encaps` / `#pkts decaps` qui augmentent |
| `show crypto map` | peer, transform-set, ACL, interface |
| `show ip nat translations` | **aucune** traduction pour 10.10.x.x ↔ 10.20.x.x |

## 🧠 Concepts d'examen
- **ESP** (protocole IP 50) : confidentialité + intégrité + authentification. **AH** (51) : intégrité/authentification sans chiffrement (incompatible NAT).
- **IKE** : UDP 500 (NAT-T : UDP 4500).
- **Tunnel mode** : nouvel en-tête IP (site-à-site). **Transport mode** : en-tête d'origine conservé (hôte-à-hôte).
- **GRE over IPsec** : GRE transporte multicast/routage dynamique (OSPF), IPsec chiffre. **DMVPN** : full-mesh dynamique hub-and-spoke.
- **VPN d'accès distant** : client (AnyConnect/Secure Client) en TLS/SSL ou IPsec ; clientless via navigateur.
