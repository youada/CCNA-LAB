# Lab 6.4 — Config-as-code : Ansible, Netmiko, Terraform, Jinja2

**Niveau** 🟠 · **Durée** 2 h · **Blueprint** 6.4, 6.6 (+ 1.12 virtualisation)

> Packet Tracer ne peut pas être piloté par Ansible/Netmiko (pas de vrai SSH vers l'extérieur). Ce lab fournit des **exemples fonctionnels** à exécuter contre de vrais équipements ou une sandbox gratuite **Cisco DevNet** (Catalyst 8000 / IOS XE always-on), ou dans CML/GNS3/EVE-NG si vous y avez accès. L'examen CCNA porte sur les **concepts** ; ces fichiers renforcent fortement le portfolio.

## 📖 Comparatif outils (examen)
| | **Ansible** | **Terraform** | Puppet | Chef |
|---|---|---|---|---|
| Modèle | **Push** | Push (déclaratif via API) | Pull (agent) | Pull (agent) |
| Agent | **Agentless** (SSH/API) | Agentless | Agent | Agent |
| Langage | **YAML** (playbooks) | **HCL** | DSL Ruby (manifests) | Ruby (recipes/cookbooks) |
| Approche | procédurale (tâches ordonnées) + modules idempotents | **déclarative** (état désiré, `plan`/`apply`, *state file*) | déclarative | procédurale |
| Usage typique | configuration des équipements | provisioning d'infrastructure (cloud, VM, réseau) | config serveurs | config serveurs |

Concepts : **idempotence** (rejouer = même résultat), **dérive de configuration** (*configuration drift*), source unique de vérité, **Git** pour le versioning, CI/CD.

## 📖 IA & ML dans les opérations réseau (nouveau blueprint v1.1)
- **IA prédictive / ML** : détection d'anomalies, prévision de capacité, corrélation d'événements (ex. Catalyst Center AI-Driven Assurance, ThousandEyes).
- **IA générative** : assistants qui génèrent des configs, résument des logs, répondent en langage naturel (ex. Cisco AI Assistant). Toujours **valider** avant de pousser en production.
- Apprentissage **supervisé** (données étiquetées) vs **non supervisé** (clustering, anomalies).

## 📖 Virtualisation (1.12)
Hyperviseur type 1 (bare-metal : ESXi, Hyper-V, KVM) vs type 2 (VirtualBox, Workstation) ; **conteneurs** (Docker : partagent le noyau, légers) ; **VRF** : plusieurs tables de routage isolées sur un même routeur.

## 🛠️ Contenu fourni
| Fichier | Rôle |
|---|---|
| [`ansible/inventory.yml`](ansible/inventory.yml) | Inventaire des équipements NetCorp |
| [`ansible/playbook-vlans.yml`](ansible/playbook-vlans.yml) | Crée les VLAN et configure NTP/Syslog (module `cisco.ios`) |
| [`ansible/playbook-backup.yml`](ansible/playbook-backup.yml) | Sauvegarde les running-configs |
| [`netmiko/backup_configs.py`](netmiko/backup_configs.py) | Sauvegarde parallèle des configs via SSH (Python) |
| [`terraform/main.tf`](terraform/main.tf) | Exemple déclaratif (provider IOS XE) |
| [`../../tools/generate_configs.py`](../../tools/generate_configs.py) | Génère les configs des switches d'accès depuis un YAML + template Jinja2 |

## 🛠️ Tâches
1. Lisez chaque fichier et annotez : quelle partie est déclarative ? où est l'idempotence ?
2. Exécutez `python tools/generate_configs.py` : il produit les configs de 3 switches d'accès dans `tools/output/`. Collez l'une d'elles dans Packet Tracer → ça marche ! (config-as-code → PT).
3. Si vous avez accès à une sandbox DevNet : adaptez `inventory.yml` et lancez `ansible-playbook -i inventory.yml playbook-backup.yml`.
