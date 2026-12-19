# Lab 7.3 — Pannes services & sécurité (base : topologie Services après la Phase 5)

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

---
## T11 — "Les PC du VLAN 10 ont une adresse en 169.254.x.x"
```
! casse.txt (DSW1)
interface Vlan10
 no ip helper-address 10.255.255.1
```
<details><summary>Solution</summary>APIPA = pas de réponse DHCP. Relais manquant sur la SVI. Autres causes à envisager : pool épuisé (`show ip dhcp pool`), DHCP snooping sans `trust` sur l'uplink, option 82, ACL qui bloque bootps.</details>

---
## T12 — "Plus d'Internet pour le VLAN 10, mais le VLAN 20 fonctionne"
```
! casse.txt (R1-EDGE)
ip access-list extended NAT-PAT-EXT
 no permit ip 10.10.10.0 0.0.0.255 any
```
<details><summary>Indices</summary>`show ip nat translations` : aucune entrée pour 10.10.10.x. `show access-lists` : compteurs.</details>
<details><summary>Solution</summary>Le VLAN 10 n'est plus sélectionné par l'ACL de NAT. Rajouter la ligne. Autres causes classiques : `ip nat inside/outside` inversés ou absents.</details>

---
## T13 — "Les utilisateurs n'ont plus de DNS mais pingent les serveurs"
```
! casse.txt (DSW1)
ip access-list extended USERS-IN
 no 20
 20 permit tcp 10.10.10.0 0.0.0.255 host 10.10.30.10 eq domain
```
<details><summary>Solution</summary>Le DNS client utilise **UDP** 53 ; l'ACL n'autorise que TCP 53. Remettre `20 permit udp ... eq domain`.</details>

---
## T14 — "Le poste de PC2 a été déplacé et ne fonctionne plus"
**Symptôme** : on a branché un nouveau PC sur ASW1 Fa0/2 (port de PC2) ; aucune connectivité, le port reste up.
```
! casse : remplacer PC2 par un nouveau PC (nouvelle MAC) alors que 2 MAC sticky sont déjà apprises,
! ou configurer maximum 1 sur Fa0/2.
```
<details><summary>Solution</summary>`show port-security interface fa0/2` → violation en mode **restrict** (port up mais trames jetées, compteur qui augmente). Supprimer les MAC sticky obsolètes (`clear port-security sticky interface fa0/2` ou `no switchport port-security mac-address sticky <mac>`).</details>

---
## T15 — "Impossible de se connecter en SSH à ASW1 depuis PC-ADMIN"
```
! casse.txt (ASW1)
no access-list 10
access-list 10 permit 10.10.10.0 0.0.0.255
```
<details><summary>Solution</summary>L'ACL VTY n'autorise plus le VLAN 99. Autres causes : `transport input telnet`, clé RSA absente (domain-name supprimé), `login local` sans utilisateur, AAA new-model sans méthode valide, SVI VLAN 99 shutdown, `ip default-gateway` manquante.</details>
