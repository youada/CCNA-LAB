# Lab 6.2 — Contrôleur SDN de Packet Tracer (Network Controller)

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 2 h · **Blueprint** 6.2, 6.3, 6.5

## 🎯 Objectifs
- Déployer le **Network Controller** de Packet Tracer (inspiré de Cisco Catalyst Center / ex-DNA Center).
- Lui faire découvrir les équipements via des *credentials* CLI.
- Explorer son API REST **northbound** : obtenir un ticket, lister les équipements et les hôtes.
- Comprendre underlay / overlay / fabric, et le fonctionnement de Catalyst Center / SD-Access.

## 🗺️ Topologie
Reprenez la topologie **Services** (Phase 4) et ajoutez :
```
   [NET-CTRL]  Network Controller (catégorie Network Devices → Network Controller / PT-Controller)
       │ Gig0
   DSW1 G1/0/12 (VLAN 99)      IP 10.10.99.254/24, GW 10.10.99.1, DNS 10.10.30.10
   PC-ADMIN (10.10.99.10) sert de poste d'administration du contrôleur
```

## 🛠️ Tâches
### A. Préparer les équipements (southbound = SSH/CLI)
1. Assurez-vous que R1-EDGE, DSW1, ASW1 acceptent **SSH** avec `admin` (lab 4.5/5.1) et que l'ACL VTY autorise **10.10.99.254**.
2. DSW1 G1/0/12 : access VLAN 99, portfast.

### B. Contrôleur
1. NET-CTRL → *Config → Gig0* : 10.10.99.254/24, GW 10.10.99.1, DNS 10.10.30.10.
2. PC-ADMIN → navigateur → `http://10.10.99.254` → créez le compte administrateur (ex. `cisco` / `cisco123!`).
3. *Provisioning → Credentials → CLI* : créez `NETCORP-SSH` (username `admin`, password et enable password de vos équipements).
4. *Provisioning → Discovery* : ajoutez une découverte CDP à partir de 10.10.99.1 (ou plage IP 10.10.99.1–10.10.99.251 + 10.255.255.1) avec le credential `NETCORP-SSH`.
5. *Network Devices* / *Topology* : vérifiez que les équipements sont **Reachable** et que la topologie est dessinée.
6. Explorez *Assurance / Hosts* : les PC découverts.

### C. API REST (navigateur de PC-ADMIN)
1. Menu → **API Docs** : lisez la doc de `POST /api/v1/ticket`, `GET /api/v1/network-device`, `GET /api/v1/host`.
2. Testez-les depuis la doc intégrée. Notez la structure JSON de la réponse.

### D. API depuis votre **vrai** ordinateur (bonus portfolio ⭐)
1. Packet Tracer → *Options → Preferences → Miscellaneous* : cochez **Enable External Access for Network Controller REST API**.
2. NET-CTRL → *Config → (Real World) Controller* : cochez **Access Enabled**, notez le port (souvent **58000**).
3. Sur votre PC réel : exécutez [`solution/pt_controller_client.py`](solution/pt_controller_client.py) (`pip install requests`, puis `python pt_controller_client.py`). Le script récupère un ticket, liste les équipements et exporte un inventaire CSV. Faites une capture → GitHub.

## ✅ Vérifications
| Où | Attendu |
|---|---|
| GUI → Network Devices | R1-EDGE, DSW1, ASW1 `Reachable` |
| API `POST /api/v1/ticket` | `201` + `{"response": {"serviceTicket": "NC-..."}}` |
| API `GET /api/v1/network-device` avec `X-Auth-Token` | `200` + liste JSON des équipements |
| Sans `X-Auth-Token` | `401` |

## 🧠 Concepts d'examen
- **SDN** : séparation plan de contrôle / plan de données ; contrôleur central ; APIs northbound (REST vers les applis) / southbound (vers les équipements : OpenFlow, NETCONF, RESTCONF, OpFlex, CLI/SSH, SNMP).
- **Underlay** = réseau physique IP (routage, liens). **Overlay** = réseau virtuel par-dessus (tunnels VXLAN). **Fabric** = underlay + overlay ensemble.
- **SD-Access** (Catalyst Center) : underlay IS-IS, plan de contrôle **LISP**, plan de données **VXLAN**, politique **Cisco TrustSec / SGT**.
- **SD-WAN** : vManage (management), vSmart (contrôle), vBond (orchestration), vEdge/cEdge (données).
- Catalyst Center vs gestion traditionnelle : intent-based, assurance (télémétrie), provisioning centralisé, APIs.
