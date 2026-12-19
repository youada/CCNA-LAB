# Lab 4.5 — SSH, sauvegarde/restauration TFTP/FTP, gestion de l'IOS

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟡→🟠 · **Durée** 1 h 30 · **Blueprint** 2.8, 4.8, 4.9

Topologie : **Services**.

## 🎯 Objectifs
- Remplacer Telnet par **SSHv2** avec authentification locale.
- Restreindre l'accès VTY au VLAN de management.
- Sauvegarder les configurations sur TFTP et FTP, restaurer une configuration.
- Copier une image IOS et changer l'image de démarrage.

## 🛠️ Tâches
### A. SSH (sur R1-EDGE, DSW1, ASW1)
1. `ip domain-name netcorp.local` (requis pour générer la clé RSA, avec le hostname).
2. `username admin privilege 15 secret Cisco123!`
3. `crypto key generate rsa` → modulus **2048**.
4. `ip ssh version 2`, `ip ssh time-out 60`, `ip ssh authentication-retries 3`.
5. `line vty 0 15` (0 4 sur le routeur selon le modèle) : `transport input ssh`, `login local`, `access-class 10 in` (ACL 10 = 10.10.99.0/24).
6. PC-ADMIN : *Command Prompt* → `ssh -l admin 10.10.99.251` ✅ ; `telnet 10.10.99.251` ❌ ; depuis PC1 `ssh` ❌ (ACL).

### B. TFTP / FTP
1. SRV-FTP → *Services* : TFTP **On** ; FTP **On** avec utilisateur `cisco` / `cisco`, permissions write/read/delete/rename/list.
2. R1-EDGE : `copy running-config tftp:` → 10.10.30.40 → `R1-EDGE-confg`. Vérifiez la présence du fichier dans le serveur.
3. FTP : `ip ftp username cisco`, `ip ftp password cisco`, puis `copy startup-config ftp:` → `R1-EDGE-startup.txt`.
4. **Restauration** : changez le hostname en `CASSE`, puis `copy tftp: running-config` (fichier `R1-EDGE-confg`). Le hostname revient-il ? Note : copier vers la running-config **fusionne** (merge) au lieu de remplacer.
5. **IOS** : `show flash:` → nom de l'image. `copy flash: tftp:` pour la sauvegarder. Ensuite (concept) : `boot system flash:<image>`, `copy run start`, `reload`.

### C. Registre de configuration et récupération de mot de passe (concept)
Lisez la procédure dans la solution (`confreg 0x2142`) — elle est demandée à l'examen.

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show ip ssh` | `SSH Enabled - version 2.0` |
| `show ssh` | sessions actives |
| `show crypto key mypubkey rsa` | clé 2048 bits |
| `show flash:` | image IOS + fichiers |
| SRV-FTP → Services → TFTP/FTP | fichiers de config présents |
