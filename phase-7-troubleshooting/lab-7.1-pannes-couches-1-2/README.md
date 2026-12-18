# Lab 7.1 — Pannes couches 1 et 2

![Topologie A](images/topologie-A.png)
![Topologie B](images/topologie-B.png)

> Schéma vectoriel : `images/topologie-A.svg` · Version web : ouvrez `site/index.html`.

---
## T01 — "Le PC3 n'a plus de réseau" (base : lab 2.4)
**Symptôme** : PC3 (VLAN 10, ASW2 Fa0/1) ne ping plus PC1. PC4 sur le même switch fonctionne.
```
! casse.txt (ASW2)
interface FastEthernet0/1
 switchport access vlan 20
```
<details><summary>Indices</summary>`show interfaces fa0/1 switchport`, `show vlan brief`.</details>
<details><summary>Solution</summary>Port placé dans le mauvais VLAN. `switchport access vlan 10`.</details>

---
## T02 — "Tout le VLAN 20 de ASW1 est isolé" (base : lab 2.4)
**Symptôme** : PC2 (VLAN 20 sur ASW1) ne joint plus PC4 (VLAN 20 sur ASW2). Le VLAN 10 fonctionne.
```
! casse.txt (ASW1)
interface range GigabitEthernet0/1 - 2
 switchport trunk allowed vlan 10,99,999
```
<details><summary>Indices</summary>`show interfaces trunk` : regardez "VLANs allowed".</details>
<details><summary>Solution</summary>VLAN 20 retiré des trunks. `switchport trunk allowed vlan add 20`.</details>

---
## T03 — "Le réseau est lent, des messages CDP apparaissent" (base : lab 2.4)
**Symptôme** : messages `%CDP-4-NATIVE_VLAN_MISMATCH` sur DSW1 ; certains PC perdent la connectivité de façon intermittente.
```
! casse.txt (ASW2)
interface GigabitEthernet0/1
 switchport trunk native vlan 1
```
<details><summary>Solution</summary>VLAN natif différent des deux côtés du trunk → trafic natif qui fuit entre VLAN. Remettre `native vlan 999`.</details>

---
## T04 — "Après l'intervention d'un stagiaire, plus personne ne passe par DSW1" (base : lab 2.4)
**Symptôme** : le trafic VLAN 10 suit un chemin sous-optimal via DSW2 ; `show spanning-tree vlan 10` montre que **ASW2** est root.
```
! casse.txt (ASW2)
spanning-tree vlan 10 priority 0
! et sur DSW1, retirer la protection :
! interface range g1/0/1 - 2 / no spanning-tree guard root
```
<details><summary>Solution</summary>Un switch d'accès est devenu root (priorité 0). Remettre la priorité par défaut sur ASW2 (`no spanning-tree vlan 10 priority 0`) et remettre **Root Guard** sur les ports de DSW1/DSW2 vers les accès pour que cela ne se reproduise pas.</details>

---
## T05 — "Le lien agrégé ne monte pas" (base : lab 2.5)
**Symptôme** : `show etherchannel summary` sur DSW1 → Po1 `(SD)`, membres `(I)` ou `(s)`. Pourtant les câbles sont bons.
```
! casse.txt (DSW2)
interface range GigabitEthernet1/0/23 - 24
 no channel-group 1
 channel-group 1 mode desirable
```
<details><summary>Indices</summary>Comparez `show etherchannel summary` des deux côtés : colonne *Protocol*.</details>
<details><summary>Solution</summary>LACP d'un côté, PAgP de l'autre. Remettre `channel-group 1 mode active` sur DSW2. Autres causes classiques à vérifier : vitesse/duplex, natif/allowed VLAN différents entre membres, passive+passive, auto+auto.</details>
