# Lab 6.3 — Python dans Packet Tracer : piloter le contrôleur

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 1 h 30 · **Blueprint** 6.5, 6.7

Prérequis : lab 6.2 terminé (contrôleur 10.10.99.254 opérationnel, compte `cisco` / `cisco123!`).

## 🎯 Objectifs
- Utiliser l'onglet **Programming** d'un PC Packet Tracer (environnement Python intégré).
- Enchaîner les appels REST : ticket → équipements → hôtes.
- Manipuler la réponse JSON (boucles, dictionnaires, filtrage).

## 🛠️ Tâches
1. PC-ADMIN → *Programming* → *New* → nom `NETCORP-API`, template **Empty - Python**.
2. Script 1 `01_ticket.py` : obtenir et afficher le `serviceTicket`.
3. Script 2 `02_devices.py` : afficher un tableau hostname / IP / type / statut.
4. Script 3 `03_hosts.py` : afficher chaque hôte et le **port du switch** auquel il est connecté.
5. Défi : script `04_audit.py` qui affiche en rouge (ou préfixe `[ALERTE]`) tout équipement non `Reachable` et compte les équipements par type.
6. *Run* et vérifiez la sortie dans la console.

> 💡 Dans PT, utilisez l'IP du contrôleur (`http://10.10.99.254/api/v1/...`, port 80) ; depuis votre vrai PC, `http://localhost:58000/api/v1/...` (voir lab 6.2 D).

Solution : [`solution/main.py`](solution/main.py).
