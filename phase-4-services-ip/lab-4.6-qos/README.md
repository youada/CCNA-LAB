# Lab 4.6 — QoS : classification, marquage, files d'attente, policing/shaping

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 1 h 30 · **Blueprint** 4.7

> ⚠️ Le support QoS de Packet Tracer est **partiel** (selon la version, certaines commandes MQC sont refusées). Ce lab combine une partie conceptuelle (indispensable pour l'examen, qui interroge surtout sur les *concepts*) et une partie pratique. Si une commande est refusée par PT, conservez-la comme exercice papier : la syntaxe est celle d'IOS réel.

## 🎯 Objectifs
- Expliquer pourquoi la voix/vidéo ont besoin de QoS (délai, gigue, perte).
- Classifier et marquer le trafic (CoS couche 2, DSCP couche 3).
- Comprendre les outils : files d'attente (CBWFQ, LLQ), congestion avoidance (WRED), policing vs shaping.
- Configurer une politique MQC sur le lien WAN de R1-EDGE.

## 📖 Concepts clés
| Caractéristique | Voix (recommandation) | Vidéo interactive |
|---|---|---|
| Délai (one-way) | ≤ 150 ms | ≤ 200–400 ms |
| Gigue | ≤ 30 ms | ≤ 30–50 ms |
| Perte | ≤ 1 % | ≤ 0,1–1 % |

| Marquage | Couche | Champ | Valeurs typiques |
|---|---|---|---|
| CoS / PCP | 2 (802.1Q) | 3 bits | Voix = 5 |
| IP Precedence | 3 | 3 bits (ancien) | Voix = 5 |
| **DSCP** | 3 | 6 bits | **EF (46)** voix, **AF41** vidéo, **CS3/AF31** signalisation, **AF21** données critiques, **DF (0)** best-effort |

PHB DSCP : `AFxy` → x = classe (1–4, file), y = probabilité de drop (1 faible – 3 forte). AF11=10, AF21=18, AF31=26, AF41=34. Formule : DSCP = 8x + 2y.

**Trust boundary** : point où l'on fait confiance au marquage (idéalement le téléphone IP / le port du switch d'accès avec `mls qos trust cos`).

| Outil | Rôle |
|---|---|
| Classification | identifier le trafic (ACL, NBAR, DSCP) |
| Marquage | écrire CoS/DSCP |
| Queuing (CBWFQ) | garantir une bande passante par classe |
| **LLQ** | file **prioritaire stricte** (voix) + CBWFQ |
| WRED | jeter aléatoirement avant saturation (évite la synchronisation TCP) |
| **Policing** | jette/remarque l'excès (entrée ou sortie), pas de mise en mémoire tampon |
| **Shaping** | met en tampon l'excès et le lisse (sortie uniquement), ajoute du délai |

## 🛠️ Tâches pratiques (R1-EDGE, sortie vers l'ISP)
1. ACL étendues : `VOICE` (UDP 16384–32767), `WEB` (TCP 80/443).
2. `class-map match-any VOICE` → `match access-group name VOICE` (ou `match dscp ef`).
3. `class-map WEB`.
4. `policy-map WAN-OUT` :
   - `class VOICE` → `priority percent 20` (LLQ) + `set dscp ef`
   - `class WEB` → `bandwidth percent 30` + `set dscp af21`
   - `class class-default` → `fair-queue`
5. `interface g0/0/1` → `service-policy output WAN-OUT`.
6. Bonus shaping : `policy-map SHAPE-50M` → `class class-default` → `shape average 50000000` → `service-policy WAN-OUT` (politique hiérarchique).
7. Vérifiez `show policy-map interface g0/0/1`.
8. Sur ASW1 : port d'un téléphone IP → `mls qos trust cos` (trust boundary).

## 🧠 Questions d'examen
1. Quelle valeur DSCP pour la voix ? → **EF = 46**.
2. Shaping ou policing pour un lien opérateur à 50 Mb/s sur une interface 1 Gb/s ? → **shaping** côté client (l'opérateur fait du policing).
3. Que se passe-t-il quand la file de sortie est pleine sans WRED ? → **tail drop** → synchronisation globale TCP.
