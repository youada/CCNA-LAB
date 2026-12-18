# 📅 Plan de révision examen CCNA 200-301

## Format de l'examen (à vérifier sur cisco.com avant inscription)
- Durée : **120 minutes**, environ 100–120 questions
- Types : QCM simple/multiple, drag & drop, **simulations (labs)**, simlets
- Pas de retour en arrière possible sur les questions
- Score de réussite : environ 825/1000 (non publié officiellement, indicatif)
- Inscription via Pearson VUE (centre ou en ligne OnVUE)

## Les 8 dernières semaines
| Semaine | Focus | Action |
|---|---|---|
| S-8 | Subnetting | 20 exercices/jour jusqu'à < 30 s par calcul |
| S-7 | Phase 1–2 en révision | Refaire 2.3, 2.4, 2.5 de mémoire |
| S-6 | Phase 3 | Refaire 3.4 et 3.5 de mémoire, lire les tables de routage |
| S-5 | Phase 4–5 | Refaire 4.2 (NAT) et 5.2 (ACL) de mémoire |
| S-4 | Phase 6 + théorie | Fiches SDN, REST, JSON, Ansible/Terraform, WLAN, IA/ML |
| S-3 | Troubleshooting | Phase 7 complète chronométrée |
| S-2 | Capstone | Reconstruire NetCorp **en moins de 4 h** |
| S-1 | Examens blancs | 3 examens blancs, analyser chaque erreur |

## Règles d'or
1. **Subnetting = points gratuits** : soyez ultra-rapides.
2. Les **simulations** valent cher : maîtrisez la CLI sans aide (pas de `?` abusif).
3. Toujours `copy run start` dans les simulations.
4. Connaître par cœur : AD, ports TCP/UDP, niveaux Syslog, états STP, coût OSPF, élection DR/BDR, codes HTTP, verbes REST.
5. Gérer le temps : ~1 min/question, plus pour les labs.

## Ports à connaître
| Port | Protocole | Port | Protocole |
|---|---|---|---|
| 20/21 TCP | FTP | 110 TCP | POP3 |
| 22 TCP | SSH | 123 UDP | NTP |
| 23 TCP | Telnet | 143 TCP | IMAP |
| 25 TCP | SMTP | 161/162 UDP | SNMP / trap |
| 53 TCP/UDP | DNS | 443 TCP | HTTPS |
| 67/68 UDP | DHCP | 514 UDP | Syslog |
| 69 UDP | TFTP | 1812/1813 UDP | RADIUS |
| 80 TCP | HTTP | 49 TCP | TACACS+ |

## Niveaux Syslog
`0 Emergency · 1 Alert · 2 Critical · 3 Error · 4 Warning · 5 Notification · 6 Informational · 7 Debugging`
Moyen mnémotechnique : **"Every Awesome Cisco Engineer Will Need Ice cream Daily"**.

## Ressources recommandées
- Cisco Networking Academy (CCNA ITN/SRWE/ENSA)
- Livres : *CCNA 200-301 Official Cert Guide* (Wendell Odom), Vol. 1 & 2
- Vidéos : Jeremy's IT Lab (gratuit), Neil Anderson
- Examens blancs : Boson ExSim-Max
