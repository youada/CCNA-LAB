# 🔧 Méthodologie de troubleshooting

## Approches
- **Bottom-up** (couche 1 → 7) : idéale quand la panne semble physique.
- **Top-down** (7 → 1) : quand une application précise échoue.
- **Divide & conquer** : commencer en couche 3 (`ping`) puis monter/descendre selon le résultat. ⭐ La plus efficace à l'examen.
- **Follow the path** : suivre le chemin du paquet saut par saut (`traceroute`).
- **Compare** : comparer avec une config qui fonctionne.

## Processus en 6 étapes
1. Définir le problème (qui, quoi, depuis quand ?)
2. Collecter les informations (`show`, `debug`, logs)
3. Analyser / isoler la couche
4. Proposer une hypothèse
5. Tester la correction (une seule modification à la fois !)
6. Documenter

## Commandes par couche
| Couche | Commandes |
|---|---|
| 1 | `show interfaces`, `show interfaces status`, `show ip interface brief`, `show controllers` |
| 2 | `show mac address-table`, `show vlan brief`, `show interfaces trunk`, `show spanning-tree`, `show etherchannel summary`, `show cdp neighbors`, `show port-security` |
| 3 | `ping`, `traceroute`, `show ip route`, `show ip ospf neighbor`, `show ip protocols`, `show arp`, `show standby brief` |
| 4–7 | `show access-lists`, `show ip nat translations`, `show ip dhcp binding`, `show ntp status`, `nslookup` |

## Checklist "le PC ne ping pas"
1. Le PC a-t-il la bonne IP/masque/passerelle ? (`ipconfig /all`)
2. Le port du switch est-il `up/up`, dans le bon VLAN ?
3. Le VLAN existe-t-il et passe-t-il sur le trunk ? (`show interfaces trunk`)
4. La passerelle (SVI / sous-interface) est-elle `up` et dans le bon sous-réseau ?
5. Le routeur a-t-il une route vers la destination ET une route retour ?
6. Une ACL ou un NAT bloque-t-il ?
