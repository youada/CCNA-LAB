# 🖥️ CCNA Lab Simulator — pratiquer sans Packet Tracer

Simulateur **hors-ligne** qui tourne entièrement dans le navigateur : aucun logiciel externe, aucune installation, aucune connexion Internet.

## Lancer

Double-cliquez sur **`index.html`** (Chrome, Edge ou Firefox).

> La progression est enregistrée automatiquement dans le navigateur (par lab). Utilisez **💾 Exporter / 📂 Importer** pour garder une copie de votre travail dans un fichier.

## Ce que vous pouvez faire

| Élément | Utilisation |
|---|---|
| **📚 Labs** | 15 labs guidés tirés du dépôt (1.1-1.3, 2.1-2.3, 3.1, 3.3, 3.4, 4.1, 4.2, 4.5, 5.2, 5.3), un lab de **dépannage aléatoire** (9 pannes des labs 7.1/7.2) et un **bac à sable** libre |
| **Topologie** | glisser pour déplacer · **double-clic** = console / bureau · **clic droit** = menu · pastilles vertes/rouges/orange = état des ports |
| **Barre d'outils** | ajouter Routeur ISR4331, Switch 2960, Switch L3 3650, PC, Serveur · **🔌 Câble** · **🗑️ Supprimer** |
| **Console IOS** | `?` aide, `Tab` complétion, abréviations (`sh ip int br`), `↑↓` historique, `Ctrl+Z`, `Ctrl+C`, coller plusieurs lignes, `| include/begin/section` |
| **PC / serveur** | Configuration IP (statique/DHCP, MAC), Invite de commandes (`ipconfig`, `ping`, `tracert`, `arp -a`, `telnet`, `ssh -l`, `nslookup`), Services serveur (DHCP, DNS, HTTP, FTP) |
| **Panneau du lab** | les étapes se cochent **toutes seules** quand la config est correcte · indices 💡 · solution 🧩 (consultable ou applicable) · questions de révision |

## Fonctionnalités simulées

- **Couche 1/2** : câbles, états `up/down/administratively down/err-disabled`, VLAN (vlan.dat), ports access/voice, trunks 802.1Q (DTP, VLAN natif + message CDP de mismatch, allowed VLAN), table MAC, **port-security** (sticky, protect/restrict/shutdown)
- **Couche 3** : ARP (premier ping perdu), SVI, router-on-a-stick, ports routés (`no switchport`), routage statique (récursif, flottant, fully specified, /32), longest match, **OSPFv2** (network / `ip ospf area`, router-ID, passive, point-à-point, DR/BDR non préemptif, timers, area/RID mismatch, coûts et reference-bandwidth, `default-information originate`)
- **Services** : DHCP (serveur IOS, serveur dédié, relais `ip helper-address`, APIPA), NAT statique / dynamique / PAT, ACL standard & étendues (numérotées/nommées, séquences, compteurs), Telnet / SSHv2 (`login local`, `transport input`, `access-class`), CDP/LLDP
- **Gestion** : modes IOS, mots de passe (type 0/5/7, `service password-encryption`), bannière, `copy run start`, `reload`, `erase startup-config`, `delete vlan.dat`, dialogue de configuration initiale

**Non calculés** (commandes acceptées et affichées dans la config, sans effet) : STP, EtherChannel, HSRP, IPv6, QoS, NTP/Syslog/SNMP, Wi-Fi. Pour les labs qui en dépendent (1.4, 2.4, 2.5, 2.7, 3.2, 3.5, 3.6, 4.3, 4.4, 4.6, 5.4-5.6, phase 6), le bac à sable reste utile pour la partie IPv4/CLI ; le reste se fait sur papier ou avec du vrai matériel. Le lab 5.1 (durcissement) et 2.6 (CDP/LLDP) se pratiquent bien dans le **bac à sable**.

## Fichiers

```
simulateur/
├── index.html            ← à ouvrir
├── css/style.css
├── build-solutions.ps1   ← régénère js/solutions.js depuis les dossiers solution/ du dépôt
└── js/
    ├── util.js  model.js  engine.js           moteur réseau
    ├── ios-parser.js  ios-session.js          analyseur et sessions CLI
    ├── ios-cmds.js  ios-config.js  ios-show.js commandes IOS
    ├── host.js                                 PC / serveurs
    ├── solutions.js                            solutions du dépôt (générées)
    ├── labs.js                                 définition des labs et vérifications
    └── ui.js                                   interface
```

Si vous modifiez un fichier `solution/*.txt` du dépôt, relancez :

```powershell
powershell -ExecutionPolicy Bypass -File .\build-solutions.ps1
```
