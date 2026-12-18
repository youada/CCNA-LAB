# Lab 1.2 — Navigation IOS & configuration de base

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟢 · **Durée** 1 h 30 · **Blueprint** 2.8, 5.3

## 🎯 Objectifs
- Maîtriser les modes IOS (user `>`, privileged `#`, config `(config)#`, sous-modes).
- Appliquer une configuration de base "propre" sur un routeur et un switch.
- Configurer l'accès de management d'un switch (SVI + passerelle par défaut).
- Sauvegarder, comparer et restaurer une configuration.

## 🗺️ Topologie
```
PC1 ── Fa0/1 [SW1] Fa0/24 ── G0/0/1 [R1]
                 │ Fa0/2
               PC-ADMIN
```
| De | Vers | Câble |
|---|---|---|
| PC1 Fa0 | SW1 Fa0/1 | Droit |
| PC-ADMIN Fa0 | SW1 Fa0/2 | Droit |
| PC-ADMIN RS232 | SW1 Console | Console |
| SW1 Fa0/24 | R1 G0/0/1 | Droit |

## 📒 Plan d'adressage
| Équipement | Interface | IP / Masque | Passerelle |
|---|---|---|---|
| R1 | G0/0/1 | 192.168.10.1 /24 | — |
| SW1 | VLAN 1 (SVI) | 192.168.10.254 /24 | 192.168.10.1 |
| PC1 | Fa0 | 192.168.10.10 /24 | 192.168.10.1 |
| PC-ADMIN | Fa0 | 192.168.10.20 /24 | 192.168.10.1 |

## 🛠️ Tâches
### A. Exploration
1. Depuis la console de SW1, parcourez les modes : `enable`, `configure terminal`, `interface fa0/1`, `exit`, `end`. Utilisez `?` et la touche **Tab**.
2. Tapez une commande inconnue (`hello`). Que se passe-t-il ? Corrigez avec `no ip domain-lookup`.
3. Repérez dans `show version` : version IOS, uptime, mémoire, registre de configuration.

### B. Configuration de base (SW1 **et** R1)
1. Hostname (`SW1`, `R1`).
2. `no ip domain-lookup`.
3. `enable secret class`.
4. Console : mot de passe `cisco`, `login`, `logging synchronous`, `exec-timeout 5 0`.
5. VTY 0-15 (0-4 sur R1 selon modèle) : mot de passe `cisco`, `login`, `transport input telnet` (SSH viendra au lab 4.5).
6. `service password-encryption` puis vérifiez dans `show run` que les mots de passe sont chiffrés (type 7).
7. Bannière MOTD : `Acces reserve au personnel autorise`.
8. Descriptions sur toutes les interfaces utilisées.

### C. Management du switch
1. SVI VLAN 1 avec 192.168.10.254/24, `no shutdown`.
2. `ip default-gateway 192.168.10.1`.
3. Depuis PC-ADMIN : `telnet 192.168.10.254`.

### D. Sauvegarde
1. `copy running-config startup-config`.
2. Modifiez le hostname en `TEST`, puis `reload` **sans** sauvegarder. Quel hostname au redémarrage ?
3. `show startup-config` vs `show running-config` : quelle différence ?

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show running-config \| include secret` | `enable secret 5 $1$...` (hash MD5) |
| `show running-config \| section line` | mots de passe `password 7 ...` |
| `show ip interface brief` (SW1) | `Vlan1 192.168.10.254 up up` |
| PC-ADMIN `telnet 192.168.10.254` | Bannière puis demande de mot de passe |

## 🧠 Questions d'examen
1. Différence `enable password` / `enable secret` ? Lequel gagne si les deux sont configurés ?
2. Pourquoi un switch L2 a-t-il besoin d'une `ip default-gateway` ?
3. Où est stockée la `startup-config` ? la `running-config` ? l'IOS ?
4. Que fait `exec-timeout 0 0` et pourquoi est-ce déconseillé ?

<details><summary>Réponses</summary>

1. `enable secret` est haché (MD5 type 5, ou mieux type 8/9 avec `algorithm-type scrypt`) ; il prend toujours le dessus sur `enable password`.
2. Pour que sa SVI de management puisse répondre à des hôtes d'autres sous-réseaux (le switch L2 ne route pas).
3. Startup = NVRAM ; running = RAM ; IOS = Flash.
4. Désactive la déconnexion automatique : une session oubliée reste ouverte (risque de sécurité).
</details>
