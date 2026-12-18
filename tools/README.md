# 🧰 Outils

| Outil | Description | Usage |
|---|---|---|
| `subnet_quiz.py` | Quiz de subnetting chronométré (réseau, broadcast, masque, wildcard, hôtes) | `python tools/subnet_quiz.py -n 20` |
| `generate_configs.py` | Génère les configs IOS des switches d'accès depuis `access_switches.yml` + `templates/access_switch.j2` (approche *infrastructure as code*) | `pip install -r tools/requirements.txt` puis `python tools/generate_configs.py` |
| `output/` | Exemple de configs générées, collables telles quelles dans Packet Tracer | |

Le client de l'API du contrôleur Packet Tracer est dans [`phase-6-automatisation/lab-6.2-controleur-sdn/solution/pt_controller_client.py`](../phase-6-automatisation/lab-6.2-controleur-sdn/solution/pt_controller_client.py).
