# Lab 4.3 — NTP, DNS et Syslog

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡 · **Durée** 1 h 30 · **Blueprint** 4.2, 4.3, 4.5

Topologie : **Services**.

## 🎯 Objectifs
- Synchroniser l'heure de tous les équipements (indispensable pour corréler les logs et pour les certificats).
- Mettre en place un DNS interne et permettre aux routeurs de résoudre des noms.
- Centraliser les journaux sur un serveur Syslog et choisir le bon niveau de sévérité.

## 🛠️ Tâches
### A. NTP
1. SRV-LOG → *Services → NTP* : **On** (notez l'heure du serveur).
2. R1-EDGE, DSW1, ASW1 : `ntp server 10.10.30.20`, `clock timezone CET 1`.
3. Bonus : faites de R1-EDGE un serveur de strate 3 pour la DMZ (`ntp master 3`) — attention, à n'utiliser que sans source externe.
4. Vérifiez `show clock detail` (source : NTP) et `show ntp status` (`Clock is synchronized, stratum 2`).

### B. DNS
1. SRV-DNS → *Services → DNS* : On, enregistrements :
   | Nom | Type | Valeur |
   |---|---|---|
   | `ftp.netcorp.local` | A | 10.10.30.40 |
   | `log.netcorp.local` | A | 10.10.30.20 |
   | `intranet.netcorp.local` | CNAME | `ftp.netcorp.local` (exemple) |
   | `www.internet.com` | A | 8.8.8.8 |
2. SRV-EXT → DNS : `www.netcorp.com` → A **198.51.100.10** (le NAT statique du lab 4.2 !).
3. R1-EDGE et DSW1 : `ip domain-lookup`, `ip name-server 10.10.30.10`, `ip domain-name netcorp.local`. Testez `ping log.netcorp.local`.
4. PC1 : `nslookup www.internet.com`, navigateur `http://www.internet.com`.

### C. Syslog
1. SRV-LOG → *Services → SYSLOG* : On.
2. Tous les équipements : `service timestamps log datetime msec`, `logging host 10.10.30.20`, `logging trap debugging` (niveau 7, pour voir les messages en lab ; en production on préférera `warnings` ou `notifications`).
3. Générez des événements : `shutdown`/`no shutdown` sur un port de ASW1, entrée/sortie du mode config.
4. Consultez les logs dans SRV-LOG. Identifiez dans `%LINK-3-UPDOWN` : facility, **sévérité (3 = error)**, mnémonique.
5. `logging buffered 16384 informational` puis `show logging`.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ntp associations` | `*~10.10.30.20` (astérisque = synchronisé) |
| `show ntp status` | `synchronized` |
| `show hosts` | cache DNS du routeur |
| `show logging` | `Trap logging: level debugging, ... Logging to 10.10.30.20` |

## 🧠 Format d'un message Syslog
```
*Dec 17 14:02:11.123: %LINK-3-UPDOWN: Interface FastEthernet0/5, changed state to down
                     │    │  └ mnémonique
                     │    └ sévérité (0-7)
                     └ facility
```
`0 Emergency 1 Alert 2 Critical 3 Error 4 Warning 5 Notification 6 Informational 7 Debugging` — `logging trap 4` envoie les niveaux 0 à 4.

## 🧠 Questions d'examen
1. Strate NTP : plus le chiffre est bas…? (plus la source est précise ; strate 16 = non synchronisé)
2. Ports : NTP ? Syslog ? DNS ?
3. Type d'enregistrement DNS pour IPv6 ? pour un serveur mail ? (AAAA, MX)

<details><summary>Réponses</summary>

1. …plus on est proche de l'horloge de référence (strate 0 = horloge atomique/GPS).
2. NTP UDP 123, Syslog UDP 514, DNS UDP/TCP 53.
3. AAAA ; MX.
</details>
