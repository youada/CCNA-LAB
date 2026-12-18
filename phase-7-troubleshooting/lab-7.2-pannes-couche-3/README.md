# Lab 7.2 — Pannes couche 3

![Topologie A](images/topologie-A.png)
![Topologie B](images/topologie-B.png)

> Schéma vectoriel : `images/topologie-A.svg` · Version web : ouvrez `site/index.html`.

---
## T06 — "PC2 ne sort pas de son réseau" (base : lab 3.3)
**Symptôme** : PC2 ping sa passerelle 10.2.0.1 mais rien au-delà ; les autres PC vont bien.
```
! casse (PC2) : passerelle 10.2.0.254
```
<details><summary>Solution</summary>Passerelle incorrecte sur l'hôte (`ipconfig`). Corriger en 10.2.0.1. Note : ping de la passerelle ≠ passerelle configurée !</details>

---
## T07 — "R3 n'a plus de route vers le LAN de R2" (base : lab 3.3)
**Symptôme** : `show ip ospf neighbor` sur R3 ne montre que R1.
```
! casse.txt (R2)
interface GigabitEthernet0/0/1
 ip ospf hello-interval 5
```
<details><summary>Indices</summary>`show ip ospf interface g0/0/1` des deux côtés : comparer Hello/Dead. `debug ip ospf hello`.</details>
<details><summary>Solution</summary>Timers Hello/Dead différents. `no ip ospf hello-interval` (ou aligner les deux côtés).</details>

---
## T08 — "Le LAN de R3 n'est plus annoncé" (base : lab 3.3)
**Symptôme** : R1 et R2 n'ont plus `10.3.0.0/24` dans leur table, mais les voisinages OSPF sont FULL.
```
! casse.txt (R3)
interface GigabitEthernet0/0/2
 no ip ospf 1 area 0
```
<details><summary>Solution</summary>Le réseau n'est plus inclus dans OSPF. `show ip ospf interface brief` sur R3 → G0/0/2 absent. Réactiver `ip ospf 1 area 0`.</details>

---
## T09 — "Internet ne marche plus nulle part" (base : lab 3.3)
**Symptôme** : tous les PC joignent les autres LAN, mais pas 8.8.8.8. R2/R3 n'ont plus de `O*E2`.
```
! casse.txt (R1)
router ospf 1
 no default-information originate
```
<details><summary>Solution</summary>La route par défaut n'est plus propagée. Remettre `default-information originate` (R1 doit lui-même avoir une route par défaut, sinon il faut `always`).</details>

---
## T10 — "Quand DSW1 perd son uplink, les utilisateurs VLAN 10 perdent Internet" (base : lab 3.5)
**Symptôme** : `shutdown` de DSW1 G1/0/24 → PC1 perd Internet ; `show standby brief` montre DSW1 toujours **Active** pour le groupe 10.
```
! casse.txt (DSW1)
interface Vlan10
 no standby 10 track GigabitEthernet1/0/24 60
! (variante plus vicieuse : standby 10 track ... 20  -> 150-20 = 130 > 100, pas de bascule)
```
<details><summary>Solution</summary>Tracking absent ou décrément insuffisant. Le décrément doit faire passer la priorité **sous** celle du standby (150 − 60 = 90 < 100) et le standby doit avoir `preempt`. Bonus : HSRP versions différentes ou groupes différents → les deux deviennent Active (split-brain).</details>
