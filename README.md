# 🌐 CCNA 200-301 — Home Lab Complet (Cisco Packet Tracer)

> Programme de labs progressif, du débutant absolu au niveau "expert CCNA", conçu pour **réussir l'examen Cisco CCNA 200-301** et servir de **pièce maîtresse de portfolio** (GitHub, CV, LinkedIn).

![Cisco Packet Tracer](https://img.shields.io/badge/Cisco-Packet%20Tracer%208.2%2B-1BA0D7?logo=cisco)
![CCNA](https://img.shields.io/badge/Certification-CCNA%20200--301-0b6e4f)
![Labs](https://img.shields.io/badge/Labs-35%2B-orange)
![Langue](https://img.shields.io/badge/Langue-Fran%C3%A7ais-blue)
![Licence](https://img.shields.io/badge/Licence-MIT-lightgrey)

---

## 🖥️ Simulateur réseau dans le navigateur

Le dépôt inclut un **simulateur hors ligne** : construisez une topologie, configurez les équipements dans une console inspirée de Cisco IOS, sans rien installer.

![Lab OSPF dans le simulateur : topologie, étapes validées et console du routeur R1](simulateur/images/ospf.png)

- **15 labs guidés**, dont les étapes se valident automatiquement (VLAN, OSPF, DHCP, NAT, ACL, port-security…)
- **9 pannes** à diagnostiquer, tirées au hasard
- **Bac à sable** pour créer ses propres réseaux

| Routage inter-VLAN | Panne mystère | Choix des labs |
|---|---|---|
| ![Ping et tracert réussis entre deux VLAN](simulateur/images/inter-vlan.png) | ![Ticket de panne et ping vers Internet en échec](simulateur/images/panne-mystere.png) | ![Liste des labs guidés](simulateur/images/liste-labs.png) |

**Pour l'essayer :** téléchargez le dépôt (*Code → Download ZIP*), décompressez-le, puis ouvrez `simulateur/index.html`. STP, EtherChannel, HSRP et IPv6, entre autres, ne sont pas simulés : voir la [documentation du simulateur](simulateur/README.md).

## 📖 Consulter les labs sans rien installer
- 🌍 **En ligne** : [youada.github.io/CCNA-LAB](https://youada.github.io/CCNA-LAB/) (GitHub Pages)
- 💻 **Hors ligne** : ouvrez **`site/index.html`** (double-clic)

Tous les labs avec leur **schéma de topologie**, l'énoncé, les vérifications et les solutions, navigables lab par lab.

![Topologie du projet final NetCorp](capstone-entreprise/images/topologie.png)

## 📊 Le projet en chiffres

| 7 phases | 37 labs | 15 pannes à diagnostiquer | 1 projet final multi-sites | 8 semaines de révision |
|:---:|:---:|:---:|:---:|:---:|

## 💼 Compétences démontrées

- **Switching** : VLAN, trunk 802.1Q, routage inter-VLAN (ROAS et SVI), Rapid PVST+, EtherChannel LACP/PAgP, CDP/LLDP
- **Routage** : statique IPv4/IPv6, routes flottantes, OSPFv2 (point-à-point et multi-accès DR/BDR), redondance HSRP
- **Services IP** : DHCP et relais, NAT/PAT, NTP, DNS, Syslog, SNMP, QoS, SSH, TFTP/FTP
- **Sécurité** : durcissement des équipements, ACL standard et étendues, port-security, DHCP snooping, DAI, AAA RADIUS/TACACS+, VPN IPsec, WPA2-Enterprise
- **Sans-fil** : WLC, LAP, WLAN sécurisés
- **Automatisation** : API REST/JSON, contrôleur SDN, Python, Jinja2, Ansible, Netmiko, Terraform
- **Développement** : simulateur réseau en JavaScript (parseur IOS, moteur L2/L3) exécuté dans le navigateur
- **Méthode** : plan d'adressage VLSM, dossier de conception, plan de tests, troubleshooting structuré et journal d'incident

## 🎯 Objectifs

- Couvrir **100 % des domaines** du blueprint CCNA 200-301 v1.1 :
  | Domaine | Poids examen | Phases du lab |
  |---|---|---|
  | 1.0 Network Fundamentals | 20 % | Phase 1 |
  | 2.0 Network Access | 20 % | Phase 2 |
  | 3.0 IP Connectivity | 25 % | Phase 3 |
  | 4.0 IP Services | 10 % | Phase 4 |
  | 5.0 Security Fundamentals | 15 % | Phase 5 |
  | 6.0 Automation & Programmability | 10 % | Phase 6 |
- Développer de vrais **réflexes de troubleshooting** (Phase 7).
- Construire un **réseau d'entreprise multi-sites complet** (Capstone) documenté comme un projet professionnel.

## 🗺️ Parcours

| Phase | Thème | Niveau | Labs |
|---|---|---|---|
| [1](phase-1-fondamentaux/) | Fondamentaux : câblage, IOS, IPv4/IPv6, subnetting | 🟢 Débutant | 1.1 → 1.5 |
| [2](phase-2-acces-reseau/) | Accès : VLAN, trunk, inter-VLAN, STP, EtherChannel, CDP/LLDP, WLAN | 🟢→🟡 | 2.1 → 2.7 |
| [3](phase-3-connectivite-ip/) | Routage : statique, OSPFv2 single/multi-accès, IPv6, HSRP | 🟡 Intermédiaire | 3.1 → 3.6 |
| [4](phase-4-services-ip/) | Services : DHCP, NAT/PAT, NTP, DNS, Syslog, SNMP, QoS, SSH, FTP/TFTP | 🟡→🟠 | 4.1 → 4.6 |
| [5](phase-5-securite/) | Sécurité : hardening, ACL, port-security, DHCP snooping, DAI, AAA, VPN, WLAN sécurisé | 🟠 Avancé | 5.1 → 5.6 |
| [6](phase-6-automatisation/) | Automatisation : JSON/REST, contrôleur SDN Packet Tracer, Python, Ansible | 🟠 Avancé | 6.1 → 6.4 |
| [7](phase-7-troubleshooting/) | Troubleshooting : 15 pannes à diagnostiquer | 🔴 Expert | 7.1 → 7.3 |
| [Capstone](capstone-entreprise/) | Réseau d'entreprise **NetCorp** multi-sites, tout intégré | 🔴 Expert | Projet final |

👉 Voir la [ROADMAP détaillée](ROADMAP.md) et le [mapping blueprint → labs](docs/blueprint-mapping.md).

## 🧱 Structure de chaque lab

```
lab-X.Y-nom/
├── README.md        # Objectifs, topologie, plan d'adressage, tâches, vérifications, défis
└── solution/        # Configurations complètes (running-config) de chaque équipement
    ├── R1.txt
    └── SW1.txt
```

Chaque `README.md` de lab suit le même format :
1. **Objectifs** et domaines CCNA couverts
2. **Topologie** (schéma ASCII + liste exacte des équipements et câbles Packet Tracer)
3. **Plan d'adressage**
4. **Tâches pas-à-pas** (à faire SANS regarder la solution)
5. **Vérifications** (commandes `show` + résultats attendus)
6. **Défis / questions d'examen**
7. **Solution** dans `solution/`

## ⚙️ Prérequis

- **Cisco Packet Tracer 8.2 ou plus récent** (gratuit via [Cisco Networking Academy](https://www.netacad.com/))
- Aucun matériel physique requis
- Équipements utilisés : routeurs **ISR 4331 / 2911**, switches **2960-24TT** et **3650-24PS** (L3), **WLC-2504**, **LAP**, PC, serveurs, **Network Controller**

> ℹ️ Les fichiers `.pkt` sont à construire soi-même en suivant chaque lab — c'est volontaire : construire la topologie fait partie de l'apprentissage. Exportez vos `.pkt` terminés dans `pkt/` pour enrichir votre portfolio.

## 🚀 Comment utiliser ce dépôt

1. Suivez les phases **dans l'ordre**.
2. Pour chaque lab : construisez la topologie → faites les tâches → validez avec les commandes de vérification → comparez avec `solution/`.
3. Cochez votre progression dans [PROGRESSION.md](PROGRESSION.md).
4. Terminez par le **Capstone** et documentez-le (captures, schéma) : c'est la vitrine du portfolio.
5. Révisez avec la [cheat-sheet des commandes](docs/cheatsheet-commandes.md) et le [plan de révision examen](docs/plan-revision-examen.md).

## 🧰 Outils Python inclus
- [`tools/subnet_quiz.py`](tools/subnet_quiz.py) : quiz de subnetting chronométré
- [`tools/generate_configs.py`](tools/generate_configs.py) : génération de configs IOS depuis YAML + Jinja2 (*infrastructure as code*)
- [`tools/diagrams/`](tools/diagrams/) : moteur qui dessine les schémas de topologie (SVG/PNG) à partir de `topologies.py`
- [`tools/site/build_site.py`](tools/site/build_site.py) : génère le site `site/index.html`
- [`pt_controller_client.py`](phase-6-automatisation/lab-6.2-controleur-sdn/solution/pt_controller_client.py) : inventaire via l'API REST du contrôleur SDN de Packet Tracer

## 📚 Documentation

- [Conventions (nommage, adressage, mots de passe)](docs/conventions.md)
- [Cheat-sheet commandes IOS](docs/cheatsheet-commandes.md)
- [Méthodologie de troubleshooting](docs/methodologie-troubleshooting.md)
- [Plan de révision examen (8 semaines)](docs/plan-revision-examen.md)
- [Mettre ce projet en valeur sur CV / GitHub / LinkedIn](docs/valoriser-portfolio.md)

## 👤 Auteur

Projet réalisé par **Youssouf** dans le cadre de la préparation à la certification Cisco CCNA 200-301.

## 📄 Licence

MIT — libre de réutilisation avec attribution.
